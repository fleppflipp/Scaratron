import type { Reply } from "../inference/inference.worker";
import { createStatistics, updateStatistics } from "../statistics/statistics";
import { initialState, type Request, type Snapshot } from "./messages";
import { JumpscareTrigger } from "../jumpscare/trigger";

const video = document.createElement("video");
video.muted = true;

const camera = document.createElement("canvas");
const face = document.createElement("canvas");

const state = initialState();
const trigger = new JumpscareTrigger();

let worker: Worker | undefined;
let timer = 0;

async function requestJumpscare(windowId: number) {
  state.jumpscareError = "";

  //  a jumpscare cant be played in dev mode on localhost
  if (location.protocol !== "chrome-extension:") {
    state.jumpscareError = "Jumpscares require extension mode.";
    return;
  }

  try {
    const result = await chrome.runtime.sendMessage({
      target: "background",
      type: "jumpscare",
      windowId,
    });

    if (!result.ok) {
      state.jumpscareError =
        result.error ?? "Check site permissions and video playback.";
    }
  } catch (error) {
    state.jumpscareError = String(error);
  }
}

function stop(status = "Stopped") {
  trigger.reset();

  clearTimeout(timer);
  worker?.terminate();
  worker = undefined;

  const stream = video.srcObject;

  if (stream instanceof MediaStream) {
    stream.getTracks().forEach((track) => track.stop());
  }

  video.srcObject = null;
  camera.width = face.width = 0;

  state.owner = null;
  state.scores = [];
  state.info = "";
  state.timing = "";
  state.status = status;
}

function start(windowId: number) {
  const current = new Worker(
    new URL("../inference/inference.worker.ts", import.meta.url),
    { type: "module" },
  );

  worker = current;
  state.owner = windowId;
  state.status = "Loading models...";

  let started = 0;
  let previous = 0;

  function fail(error: unknown) {
    if (worker !== current) return;

    console.error(error);
    stop("Monitoring failed. Check the offscreen console.");
  }

  async function capture() {
    if (worker !== current) return;

    started = performance.now();

    try {
      const frame = await createImageBitmap(video);

      if (worker !== current) return frame.close();

      current.postMessage(frame, [frame]);
    } catch (error) {
      fail(error);
    }
  }

  async function openCamera() {
    state.status = "Opening camera...";

    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480, frameRate: 30 },
      audio: false,
    });

    if (worker !== current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    stream.getVideoTracks()[0].onended = () => fail("Camera disconnected");

    video.srcObject = stream;

    await video.play();
    await capture();
  }

  current.onerror = (event) => fail(event.message);

  current.onmessage = ({ data }: MessageEvent<Reply>) => {
    if (worker !== current) return;

    if (data.type === "error") return fail(data.message);

    if (data.type === "ready") {
      state.info = data.info;
      return openCamera().catch(fail);
    }

    const now = performance.now();
    const fps = previous ? (1000 / (now - previous)).toFixed(1) : "-";

    previous = now;

    state.timing = `Total: ${(now - started).toFixed(1)} ms | ${fps} FPS`;

    if (data.type === "result") {
      const { preview, scores, detection, preprocessing, inference } = data;

      face.width = preview.width;
      face.height = preview.height;
      face.getContext("2d")!.drawImage(preview, 0, 0);
      preview.close();

      state.status = "Face detected";
      state.scores = scores;

      if (!state.labels.length) state.labels = scores.map((s) => s.label);

      state.timing += ` | Detection: ${detection.toFixed(1)} ms | Preprocessing: ${preprocessing.toFixed(1)} ms | Inference: ${inference.toFixed(1)} ms`;
    } else {
      face.width = 0;
      state.scores = [];
      state.status = `No valid face | Faces detected: ${data.count}`;
    }

    state.statistics = updateStatistics(state.statistics, state.scores);
    if (trigger.update(state.scores, state.settings, now)) {
      void requestJumpscare(windowId);
    }

    const delay = state.interval - (performance.now() - started);

    timer = window.setTimeout(capture, Math.max(0, delay));
  };

  current.postMessage(new URL("./", document.baseURI).href);
}

export function handle({ windowId, command }: Request): Snapshot {
  if (state.owner !== null && state.owner !== windowId) {
    return {
      ...initialState(),
      owner: state.owner,
      status: "Running in another window.",
    };
  }

  switch (command.type) {
    case "start":
      if (state.owner === null) start(windowId);
      break;

    case "stop":
      if (state.owner === windowId) stop();
      break;

    case "reset":
      state.statistics = createStatistics();
      break;
    case "settings":
      state.settings = { ...state.settings, ...command.settings };
      trigger.reset();
      break;

    case "test":
      void requestJumpscare(windowId);
      break;

    case "interval":
      if (
        Number.isInteger(command.ms) &&
        command.ms >= 33 &&
        command.ms <= 5000
      ) {
        state.interval = command.ms;
      }
      break;
  }

  if (command.type !== "read" || video.readyState < 2 || state.owner === null) {
    return { ...state };
  }

  camera.width = 320;
  camera.height = Math.round((320 * video.videoHeight) / video.videoWidth);

  camera.getContext("2d")!.drawImage(video, 0, 0, camera.width, camera.height);

  return {
    ...state,
    camera: camera.toDataURL("image/jpeg", 0.75),
    face: face.width ? face.toDataURL() : "",
  };
}
