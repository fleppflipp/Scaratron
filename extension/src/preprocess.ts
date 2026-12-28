export type Preprocessing = {
  resize_size: number;
  crop_size: number;
  mean: number[];
  std: number[];
  pixel_scale: number;
  resize_mode: string;
  crop_mode: string;
  interpolation: string;
  antialias: boolean;
};

//  python and js round a bit differently, this makes it that js rounds the same
//  for eg.  round(42.5) -> 42, Math.round(42.5); -> 43
function centerOffset(difference: number): number {
  const half = difference / 2;
  return Number.isInteger(half) ? half : Math.round(half / 2) * 2;
}

export function preprocessImage(
  image: ImageBitmap,
  canvas: HTMLCanvasElement,
  config: Preprocessing,
): Float32Array {
  const { resize_size, crop_size, pixel_scale, mean, std } = config;
  const shorter = Math.min(image.width, image.height);
  const width = Math.floor((image.width * resize_size) / shorter);
  const height = Math.floor((image.height * resize_size) / shorter);

  canvas.width = crop_size;
  canvas.height = crop_size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas unavailable");
  }

  ctx.imageSmoothingQuality = config.antialias ? "high" : "low";
  ctx.drawImage(
    image,
    -centerOffset(width - crop_size),
    -centerOffset(height - crop_size),
    width,
    height,
  );

  const pixels = ctx.getImageData(0, 0, crop_size, crop_size).data;
  const count = crop_size * crop_size;
  const data = new Float32Array(3 * count);

  //    we convert to N, C, H, W
  for (let i = 0; i < count; i++) {
    for (let c = 0; c < 3; c++) {
      const value = pixels[4 * i + c] / pixel_scale;
      data[c * count + i] = (value - mean[c]) / std[c];
    }
  }

  return data;
}
