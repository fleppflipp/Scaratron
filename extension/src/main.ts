import { loadModel } from "./model";
import { preprocessImage } from "./preprocess";

const status = document.querySelector<HTMLElement>("#status")!;
const picker = document.querySelector<HTMLInputElement>("#image")!;
const canvas = document.querySelector<HTMLCanvasElement>("#preview")!;
const results = document.querySelector<HTMLOListElement>("#results")!;
const timing = document.querySelector<HTMLElement>("#timing")!;

function showError(error: unknown) {
  console.error(error);
  status.textContent = error instanceof Error ? error.message : "Hiba";
}

async function main() {
  const { metadata, backend, predict } = await loadModel();
  const ready = `${metadata.architecture} | ${backend}`;
  status.textContent = ready;
  picker.disabled = false;

  picker.addEventListener("change", async () => {
    const file = picker.files?.[0];
    if (!file) return;

    picker.disabled = true;
    results.replaceChildren();
    timing.textContent = "";
    let image: ImageBitmap | undefined;

    try {
      image = await createImageBitmap(file);
      const data = preprocessImage(image, canvas, metadata.preprocessing);
      const start = performance.now();
      const scores = await predict(data);
      const elapsed = performance.now() - start;

      scores.sort((a, b) => b.score - a.score);
      for (const { label, score } of scores) {
        const item = document.createElement("li");
        item.textContent = `${label}: ${(score * 100).toFixed(2)}%`;
        results.append(item);
      }

      status.textContent = ready;
      timing.textContent = `Predikció: ${elapsed.toFixed(2)} ms`;
    } catch (error) {
      showError(error);
    } finally {
      image?.close();
      picker.value = "";
      picker.disabled = false;
    }
  });
}

main().catch(showError);
