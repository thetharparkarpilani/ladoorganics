export const COMMUNITY_IMAGE_MAX_WIDTH = 1080;
export const COMMUNITY_IMAGE_MAX_BYTES = 200 * 1024; // Strictly < 200KB

type CompressOptions = {
  maxWidth?: number;
  maxBytes?: number;
};

function renderCanvasToWebPBlob(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Your browser could not encode this image as WebP."));
          return;
        }
        resolve(blob);
      },
      "image/webp",
      quality
    );
  });
}

function loadHtmlImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read the selected image file."));
    };
    img.src = objectUrl;
  });
}

/**
 * Downscales a user-selected image to at most 1080px wide and encodes it
 * into WebP strictly under 200KB before uploading to Supabase Storage.
 */
export async function compressImageToWebP(
  file: File,
  options: CompressOptions = {}
): Promise<File> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select an image file (JPG, PNG, or WebP).");
  }

  const maxWidth = options.maxWidth ?? COMMUNITY_IMAGE_MAX_WIDTH;
  const maxBytes = options.maxBytes ?? COMMUNITY_IMAGE_MAX_BYTES;
  const img = await loadHtmlImage(file);

  const naturalWidth = Math.max(1, img.naturalWidth || img.width);
  const naturalHeight = Math.max(1, img.naturalHeight || img.height);
  const baseScale = naturalWidth > maxWidth ? maxWidth / naturalWidth : 1;

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas image processing is unavailable in this browser.");
  }

  const drawAtScale = (scaleFactor: number) => {
    const width = Math.max(1, Math.round(naturalWidth * baseScale * scaleFactor));
    const height = Math.max(1, Math.round(naturalHeight * baseScale * scaleFactor));
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
  };

  drawAtScale(1);

  const qualities = [0.84, 0.72, 0.6, 0.48, 0.36, 0.26];
  let bestBlob: Blob | null = null;

  for (const quality of qualities) {
    const blob = await renderCanvasToWebPBlob(canvas, quality);
    if (blob.type && blob.type !== "image/webp") {
      throw new Error("WebP encoding is not supported by this browser.");
    }
    bestBlob = blob;
    if (blob.size < maxBytes) {
      break;
    }
  }

  if (bestBlob && bestBlob.size >= maxBytes) {
    for (const shrink of [0.8, 0.64, 0.5, 0.38]) {
      drawAtScale(shrink);
      const blob = await renderCanvasToWebPBlob(canvas, 0.42);
      bestBlob = blob;
      if (blob.size < maxBytes) {
        break;
      }
    }
  }

  if (!bestBlob || bestBlob.size >= maxBytes) {
    throw new Error("Image could not be compressed below 200KB. Please pick a smaller image.");
  }

  const sanitizedName =
    file.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 48) ||
    "community-post";

  return new File([bestBlob], `${sanitizedName}.webp`, {
    type: "image/webp",
    lastModified: Date.now(),
  });
}
