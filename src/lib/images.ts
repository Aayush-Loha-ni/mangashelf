import type { PreparedImage } from '../types';
import { randomSuffix } from './libraryOps';

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
export const MAX_GIF_BYTES = 10 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export interface PrepareOptions {
  kind: 'cover' | 'page';
}

export function isAcceptedImage(file: File): boolean {
  if (ACCEPTED_TYPES.has(file.type)) return true;
  return /\.(jpe?g|png|webp|gif)$/i.test(file.name) && !file.type;
}

function loadImageElement(file: File): Promise<{ image: HTMLImageElement; revoke: () => void }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => resolve({ image, revoke: () => URL.revokeObjectURL(url) });
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('This file could not be read as an image.'));
    };
    image.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('The browser could not compress this image. Try another file.'));
      },
      'image/webp',
      quality,
    );
  });
}

/**
 * Compress a cover or comic page in the browser before it goes to GitHub.
 * Covers are capped at 720 x 1080. Pages are capped at 1600 x 8000 so long
 * vertical strips stay readable without eating the repository size limit.
 * Animated GIFs are kept as-is (up to 10 MB) so the animation survives.
 */
export async function prepareImage(file: File, options: PrepareOptions): Promise<PreparedImage> {
  if (!isAcceptedImage(file)) {
    throw new Error(`"${file.name}" is not a JPG, PNG, WebP or GIF image.`);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`"${file.name}" is larger than 25 MB. Resize it and try again.`);
  }

  const { image, revoke } = await loadImageElement(file);

  try {
    const sourceWidth = image.naturalWidth;
    const sourceHeight = image.naturalHeight;
    if (!sourceWidth || !sourceHeight) throw new Error(`"${file.name}" has no readable dimensions.`);

    const isGif = file.type === 'image/gif' || /\.gif$/i.test(file.name);
    if (isGif) {
      if (file.size > MAX_GIF_BYTES) {
        throw new Error(`"${file.name}" is a GIF larger than 10 MB. Split or compress it first.`);
      }
      return {
        id: `${Date.now()}-${randomSuffix(5)}`,
        name: file.name,
        blob: file,
        width: sourceWidth,
        height: sourceHeight,
        ext: 'gif',
        mime: 'image/gif',
        size: file.size,
        previewUrl: URL.createObjectURL(file),
      };
    }

    const maxWidth = options.kind === 'cover' ? 720 : 1600;
    const maxHeight = options.kind === 'cover' ? 1080 : 8000;
    const scale = Math.min(1, maxWidth / sourceWidth, maxHeight / sourceHeight);
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('This browser cannot resize images. Try a different browser.');
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, width, height);

    let quality = options.kind === 'cover' ? 0.86 : 0.82;
    let blob = await canvasToBlob(canvas, quality);
    // Keep single blobs well under GitHub's recommended size.
    while (blob.size > 4.5 * 1024 * 1024 && quality > 0.55) {
      quality -= 0.1;
      blob = await canvasToBlob(canvas, quality);
    }
    if (blob.size > 8 * 1024 * 1024) {
      throw new Error(`"${file.name}" is still too large after compression. Split the page into smaller images.`);
    }

    return {
      id: `${Date.now()}-${randomSuffix(5)}`,
      name: file.name,
      blob,
      width,
      height,
      ext: 'webp',
      mime: 'image/webp',
      size: blob.size,
      previewUrl: URL.createObjectURL(blob),
    };
  } finally {
    revoke();
  }
}

export function revokeImage(image: PreparedImage | null | undefined): void {
  if (image?.previewUrl) URL.revokeObjectURL(image.previewUrl);
}
