import * as ort from "onnxruntime-web/webgpu";
import wasmUrl from "../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.wasm?url";
import type { Preprocessing } from "./preprocess";

type ModelMetadata = {
  architecture: string;
  class_names: string[];
  input: {
    name: string;
    shape: number[];
    dtype: string;
    layout: string;
    color_space: string;
  };
  preprocessing: Preprocessing;
  output: { name: string; type: string; shape: number[] };
};

async function loadMetadata(base: string): Promise<ModelMetadata> {
  const response = await fetch(new URL("metadata.json", base));
  if (!response.ok) {
    throw new Error("Cannot load metadata.json");
  }

  const metadata: ModelMetadata = await response.json();
  const { input, output, preprocessing: p, class_names: labels } = metadata;
  const size = p.crop_size;

  if (
    input.dtype !== "float32" ||
    input.layout !== "NCHW" ||
    input.color_space !== "RGB" ||
    input.shape.join() !== `1,3,${size},${size}` ||
    p.resize_mode !== "shorter_side" ||
    p.crop_mode !== "center" ||
    p.interpolation !== "bilinear" ||
    p.mean.length !== 3 ||
    p.std.length !== 3 ||
    output.type !== "logits" ||
    output.shape.join() !== `1,${labels.length}`
  ) {
    throw new Error("Unsupported model configuration");
  }

  return metadata;
}

async function createSession(base: string) {
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = { wasm: new URL(wasmUrl, location.href).href };

  const create = (provider: string) =>
    ort.InferenceSession.create(new URL("model.onnx", base).href, {
      executionProviders: [provider],
    });

  try {
    return { session: await create("webgpu"), backend: "WebGPU" };
  } catch (error) {
    console.warn("WebGPU failed, trying WASM", error);
    return { session: await create("wasm"), backend: "WASM" };
  }
}

function softmax(logits: Float32Array): number[] {
  const max = Math.max(...logits);
  const values = Array.from(logits, (value) => Math.exp(value - max));
  const sum = values.reduce((total, value) => total + value, 0);
  return values.map((value) => value / sum);
}

export async function loadModel(base: string) {
  const metadata = await loadMetadata(base);
  const { session, backend } = await createSession(base);
  const { input, output, class_names: labels } = metadata;

  if (
    session.inputNames[0] !== input.name ||
    session.outputNames[0] !== output.name
  ) {
    throw new Error("Model and metadata names differ");
  }

  async function predict(data: Float32Array) {
    const tensor = new ort.Tensor("float32", data, input.shape);
    const outputs = await session.run({ [input.name]: tensor });
    const logits = outputs[output.name].data;

    if (!(logits instanceof Float32Array) || logits.length !== labels.length) {
      throw new Error("Unexpected model output");
    }

    const scores = softmax(logits);
    return labels.map((label, index) => ({ label, score: scores[index] }));
  }

  return { metadata, backend, predict };
}
