import type { Reply } from "./inference.worker";

const video = document.querySelector("video")!;
const preview = document.querySelector("canvas")!;
const context = preview.getContext("bitmaprenderer")!;
const interval = document.querySelector("input")!;
const button = document.querySelector("button")!;
const status = document.querySelector("#status")!;
const info = document.querySelector("#info")!;
const results = document.querySelector("ol")!;
const timing = document.querySelector("#timing")!;

let worker: Worker | undefined;
let stream: MediaStream | undefined;
let callback = 0;

function clearResult() {
  context.transferFromImageBitmap(null);
  results.replaceChildren();
  timing.textContent = "";
}

function stop(message = "Leállítva") {
  video.cancelVideoFrameCallback(callback);
  worker?.terminate();
  worker = undefined;
  stream?.getTracks().forEach((track) => track.stop());
  stream = undefined;
  video.srcObject = null;
  clearResult();
  info.textContent = "";
  status.textContent = message;
  button.textContent = "Indítás";
}

function render(reply: Extract<Reply, { type: "result" }>) {
  const { preview: image, scores, detection, preprocessing, inference } = reply;
  preview.width = image.width;
  preview.height = image.height;
  context.transferFromImageBitmap(image);
  status.textContent = "Egy arc";
  results.replaceChildren();
  for (const { label, score } of scores.sort((a, b) => b.score - a.score)) {
    const item = document.createElement("li");
    item.textContent = `${label} · ${(score * 100).toFixed(1)}%`;
    results.append(item);
  }
  return `Detektálás ${detection.toFixed(1)} ms · Előkészítés ${preprocessing.toFixed(1)} ms · ResNet ${inference.toFixed(1)} ms`;
}

function start() {
  const current = new Worker(
    new URL("./inference.worker.ts", import.meta.url),
    { type: "module" },
  );
  worker = current;
  button.textContent = "Leállítás";
  status.textContent = "Modellek betöltése…";
  let started = -Infinity;
  let previous = 0;

  function fail(error: unknown) {
    if (worker === current) stop(String(error));
  }

  function schedule() {
    callback = video.requestVideoFrameCallback(capture);
  }

  async function capture() {
    if (worker !== current) return;
    const delay = interval.validity.valid ? interval.valueAsNumber : 200;
    if (performance.now() - started < delay) return schedule();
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
    const media = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480, frameRate: 30 },
      audio: false,
    });
    if (worker !== current) {
      media.getTracks().forEach((track) => track.stop());
      return;
    }
    stream = media;
    media.getVideoTracks()[0].onended = () => fail("A kamera leállt");
    video.srcObject = media;
    await video.play();
    if (worker === current) schedule();
  }

  current.onerror = (event) => fail(event.message || "Worker hiba");
  current.onmessage = ({ data }: MessageEvent<Reply>) => {
    if (worker !== current) return;
    if (data.type === "error") return fail(data.message);
    if (data.type === "ready") {
      info.textContent = data.info;
      status.textContent = "Kamera indítása…";
      return openCamera().catch(fail);
    }

    const now = performance.now();
    const fps = previous ? (1000 / (now - previous)).toFixed(1) : "–";
    previous = now;
    const total = `Összesen ${(now - started).toFixed(1)} ms · ${fps} FPS`;
    if (data.type === "unknown") {
      clearResult();
      status.textContent = `Nincs érvényes kivágás · Arcok száma ${data.count}`;
      timing.textContent = total;
    } else {
      timing.textContent = `${render(data)} · ${total}`;
    }
    schedule();
  };
  current.postMessage(new URL("./", document.baseURI).href);
}

button.onclick = () => (worker ? stop() : start());
window.addEventListener("pagehide", () => stop());
