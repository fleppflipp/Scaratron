import { useEffect, useRef, useState } from "react";
import type { Reply } from "../inference/inference.worker";
import {
  createStatistics,
  updateStatistics,
  type Score,
} from "../statistics/statistics";

export function useMonitoring() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const intervalRef = useRef(200);

  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("Ready");
  const [info, setInfo] = useState("");
  const [scores, setScores] = useState<Score[]>([]);
  const [labels, setLabels] = useState<string[]>([]);
  const [timing, setTiming] = useState("");
  const [statistics, setStatistics] = useState(createStatistics);

  useEffect(() => {
    if (!running) return;

    const video = videoRef.current!;
    const preview = previewRef.current!;
    const context = preview.getContext("bitmaprenderer")!;

    const worker = new Worker(
      new URL("../inference/inference.worker.ts", import.meta.url),
      { type: "module" },
    );

    let stream: MediaStream | undefined;
    let callback = 0;
    let started = -Infinity;
    let previous = 0;
    let active = true;

    function fail(error: unknown) {
      if (!active) return;

      console.error(error);
      setStatus("Monitoring failed. Check the console.");
      setRunning(false);
    }

    function schedule() {
      callback = video.requestVideoFrameCallback(capture);
    }

    async function capture() {
      if (!active) return;

      if (performance.now() - started < intervalRef.current) {
        return schedule();
      }

      started = performance.now();

      try {
        const frame = await createImageBitmap(video);

        if (!active) return frame.close();

        worker.postMessage(frame, [frame]);
      } catch (error) {
        fail(error);
      }
    }

    async function openCamera() {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, frameRate: 30 },
        audio: false,
      });

      if (!active) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }

      stream = media;
      media.getVideoTracks()[0].onended = () => fail("Camera disconnected");

      video.srcObject = media;
      await video.play();

      if (active) schedule();
    }

    worker.onerror = (event) => fail(event.message);

    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (!active) return;

      if (data.type === "error") return fail(data.message);

      if (data.type === "ready") {
        setInfo(data.info);
        setStatus("Starting camera...");
        return openCamera().catch(fail);
      }

      const now = performance.now();
      const fps = previous ? (1000 / (now - previous)).toFixed(1) : "-";
      previous = now;

      const total = `${(now - started).toFixed(1)} ms | ${fps} FPS`;

      if (data.type === "unknown") {
        context.transferFromImageBitmap(null);
        setScores([]);
        setStatus(`No valid face | Faces detected: ${data.count}`);
        setStatistics((current) => updateStatistics(current, []));
        setTiming(total);
      } else {
        const {
          preview: image,
          scores,
          detection,
          preprocessing,
          inference,
        } = data;

        preview.width = image.width;
        preview.height = image.height;
        context.transferFromImageBitmap(image);

        setScores(scores);
        setLabels((current) =>
          current.length ? current : scores.map(({ label }) => label),
        );
        setStatus("Face detected");
        setStatistics((current) => updateStatistics(current, scores));

        setTiming(
          `Detection: ${detection.toFixed(1)} ms | Preprocessing: ${preprocessing.toFixed(1)} ms | Inference: ${inference.toFixed(1)} ms | Total: ${total}`,
        );
      }

      schedule();
    };

    worker.postMessage(new URL("./", document.baseURI).href);

    function handlePageHide() {
      setRunning(false);
      setStatus("Stopped");
    }

    window.addEventListener("pagehide", handlePageHide);

    return () => {
      active = false;
      window.removeEventListener("pagehide", handlePageHide);
      video.cancelVideoFrameCallback(callback);
      worker.terminate();
      stream?.getTracks().forEach((track) => track.stop());
      video.srcObject = null;
      context.transferFromImageBitmap(null);
    };
  }, [running]);

  function start() {
    setStatus("Loading models...");
    setInfo("");
    setScores([]);
    setTiming("");
    setRunning(true);
  }

  function stop() {
    setRunning(false);
    setStatus("Stopped");
    setScores([]);
    setTiming("");
  }

  function setIntervalMs(value: number) {
    if (Number.isFinite(value) && value >= 33 && value <= 5000) {
      intervalRef.current = value;
    }
  }

  function resetStatistics() {
    setStatistics(createStatistics());
  }

  return {
    videoRef,
    previewRef,
    running,
    status,
    info,
    scores,
    labels,
    timing,
    statistics,
    start,
    stop,
    setIntervalMs,
    resetStatistics,
  };
}
