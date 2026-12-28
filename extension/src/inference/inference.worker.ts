import { faceSquare, loadDetector } from "./face";
import { loadModel } from "./model";
import { preprocessImage } from "./preprocess";

type Input = string | ImageBitmap;

async function initialize(base: string) {
  const { detector, device } = await loadDetector(base);
  const { metadata, backend, predict } = await loadModel(base);
  const canvas = new OffscreenCanvas(1, 1);

  async function analyze(frame: ImageBitmap) {
    const start = performance.now();
    const { detections } = detector.detectForVideo(frame, start);
    const detected = performance.now();

    const count = detections.length;
    //  we only detect if there is one face on the screen
    const box = count === 1 ? detections[0].boundingBox : undefined;
    const rect = box && faceSquare(box, frame.width, frame.height);

    if (!rect) return { type: "unknown", count } as const;

    const { x, y, size } = rect;
    const face = await createImageBitmap(frame, x, y, size, size);
    let data: Float32Array;
    try {
      data = preprocessImage(face, canvas, metadata.preprocessing);
    } finally {
      face.close();
    }

    const prepared = performance.now();
    const scores = await predict(data);
    return {
      type: "result",
      scores,
      detection: detected - start,
      preprocessing: prepared - detected,
      inference: performance.now() - prepared,
      preview: canvas.transferToImageBitmap(),
    } as const;
  }

  return {
    analyze,
    info: `MediaPipe ${device} · ${metadata.architecture} ${backend}`,
  };
}

type Pipeline = Awaited<ReturnType<typeof initialize>>;
export type Reply =
  | { type: "ready"; info: string }
  | { type: "error"; message: string }
  | Awaited<ReturnType<Pipeline["analyze"]>>;

let pipeline: Pipeline;

function send(reply: Reply) {
  const transfer = reply.type === "result" ? [reply.preview] : [];
  self.postMessage(reply, { transfer });
}

self.onmessage = async ({ data }: MessageEvent<Input>) => {
  try {
    if (typeof data === "string") {
      pipeline = await initialize(data);
      send({ type: "ready", info: pipeline.info });
    } else {
      send(await pipeline.analyze(data));
    }
  } catch (error) {
    send({ type: "error", message: String(error) });
  } finally {
    if (typeof data !== "string") data.close();
  }
};
