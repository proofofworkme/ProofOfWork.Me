// Shrinks one image to WebP in the browser, for a tweet screenshot that is
// paid for by the byte. Nothing leaves the device: the image is decoded,
// scaled on a canvas and re-encoded locally. Re-encoding also drops EXIF and
// other metadata the original file carried.

export const TWEET_SHOT_BUDGET_BYTES = 15_000;
export const TWEET_SHOT_WIDTHS = [560, 400] as const;
export const TWEET_SHOT_QUALITIES = [0.5, 0.42, 0.35, 0.28, 0.2] as const;
/** Decoding larger sources can exhaust memory on phones. */
export const IMAGE_COMPRESS_MAX_SOURCE_PIXELS = 40_000_000;
export const IMAGE_COMPRESS_MAX_SOURCE_BYTES = 20_000_000;

export type CompressedImage = {
  bytes: Uint8Array;
  height: number;
  mime: "image/webp";
  quality: number;
  sourceBytes: number;
  width: number;
  /** False when even the smallest setting stayed above the budget. */
  withinBudget: boolean;
};

export type ImageCompressStep = { width: number; quality: number };

/**
 * Largest and clearest first: every quality at the wide size, then every
 * quality at the narrow size. A source is never scaled up, so a narrow image
 * gets one pass at its own width.
 */
export function imageCompressSteps(
  sourceWidth: number,
  widths: readonly number[] = TWEET_SHOT_WIDTHS,
  qualities: readonly number[] = TWEET_SHOT_QUALITIES,
): ImageCompressStep[] {
  const seen = new Set<number>(), steps: ImageCompressStep[] = [];
  for (const target of widths) {
    const width = Math.max(1, Math.min(Math.floor(target), Math.floor(sourceWidth)));
    if (seen.has(width)) continue;
    seen.add(width);
    for (const quality of qualities) steps.push({ width, quality });
  }
  return steps;
}

async function decodeImage(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // Fall through to the element decoder, which reads a few more formats.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("unreadable"));
      image.src = url;
    });
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, close: () => undefined };
  } catch {
    throw new Error("That file could not be read as an image.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function encodeWebp(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", quality));
}

/**
 * Returns the first encoding within the budget, trying the steps in order, or
 * the smallest one produced when none fits. The caller decides whether an
 * over-budget image is still worth posting.
 */
export async function compressImageToBudget(
  file: Blob,
  {
    budgetBytes = TWEET_SHOT_BUDGET_BYTES,
    qualities = TWEET_SHOT_QUALITIES,
    widths = TWEET_SHOT_WIDTHS,
  }: { budgetBytes?: number; qualities?: readonly number[]; widths?: readonly number[] } = {},
): Promise<CompressedImage> {
  if (!file.size) throw new Error("That image is empty.");
  if (file.size > IMAGE_COMPRESS_MAX_SOURCE_BYTES) throw new Error("Choose an image under 20 MB.");
  const decoded = await decodeImage(file);
  try {
    if (!decoded.width || !decoded.height) throw new Error("That file could not be read as an image.");
    if (decoded.width * decoded.height > IMAGE_COMPRESS_MAX_SOURCE_PIXELS) {
      throw new Error("That image is too large to shrink here. Crop it to the tweet and try again.");
    }
    const canvas = document.createElement("canvas");
    let smallest: CompressedImage | undefined, drawnWidth = 0;
    for (const step of imageCompressSteps(decoded.width, widths, qualities)) {
      if (step.width !== drawnWidth) {
        canvas.width = step.width;
        canvas.height = Math.max(1, Math.round(decoded.height * step.width / decoded.width));
        const context = canvas.getContext("2d");
        if (!context) throw new Error("This browser cannot prepare the image.");
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        // A transparent source would otherwise encode with an alpha plane.
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);
        drawnWidth = step.width;
      }
      const blob = await encodeWebp(canvas, step.quality);
      // A browser without a WebP encoder silently answers with PNG.
      if (!blob || blob.type !== "image/webp") {
        throw new Error("This browser cannot make a WebP image. Use a current Chrome, Edge, Firefox or Safari.");
      }
      const result: CompressedImage = {
        bytes: new Uint8Array(await blob.arrayBuffer()), height: canvas.height, mime: "image/webp",
        quality: step.quality, sourceBytes: file.size, width: canvas.width, withinBudget: blob.size <= budgetBytes,
      };
      if (result.withinBudget) return result;
      if (!smallest || result.bytes.byteLength < smallest.bytes.byteLength) smallest = result;
    }
    if (!smallest) throw new Error("The image could not be prepared.");
    return smallest;
  } finally {
    decoded.close();
  }
}
