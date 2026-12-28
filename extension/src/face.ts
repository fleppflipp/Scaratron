import { FaceDetector, type BoundingBox } from "@mediapipe/tasks-vision";

//  by default it should we downloaded from the web, but we can bundle it, and with ?url treat it like it came from the web
import loader from "@mediapipe/tasks-vision/vision_wasm_module_internal.js?url";
import binary from "@mediapipe/tasks-vision/vision_wasm_module_internal.wasm?url";

export async function loadDetector(base: string) {
  const script = new URL(loader, location.href);
  const wasmBinaryPath = new URL(binary, location.href).href;
  const modelAssetPath = new URL("face.tflite", base).href;

  const create = (delegate: "GPU" | "CPU") =>
    FaceDetector.createFromOptions(
      //  the browser caches modules baes on url, if we cant load from gpu, then the #delegate, makes the url different, so the browser can use the
      //  failed gpu assests
      { wasmLoaderPath: `${script.href}#${delegate}`, wasmBinaryPath },
      {
        baseOptions: { modelAssetPath, delegate },
        runningMode: "VIDEO",
      },
    );

  try {
    return { detector: await create("GPU"), device: "GPU" };
  } catch (error) {
    console.warn("MediaPipe GPU failed", error);
    return { detector: await create("CPU"), device: "CPU" };
  }
}

export function faceSquare(box: BoundingBox, w: number, h: number) {
  const { originX: x, originY: y, width, height } = box;
  if (x < 0 || y < 0 || x + width > w || y + height > h) return null;
  const side = Math.max(width, height);
  const size = Math.min(Math.ceil(side * 1.3), w, h);
  if (size < side || width <= 0 || height <= 0) return null;

  const offset = (center: number, limit: number) =>
    Math.max(0, Math.min(Math.round(center - size / 2), limit - size));

  return { x: offset(x + width / 2, w), y: offset(y + height / 2, h), size };
}
