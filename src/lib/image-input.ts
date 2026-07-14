const IMAGE_EXTENSIONS = new Set([
  "heic",
  "heif",
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
  "bmp",
  "tiff",
  "tif",
  "avif",
]);

const CLIPBOARD_IMAGE_HINTS = [
  "image/",
  "heic",
  "heif",
  "jpeg",
  "jpg",
  "png",
  "webp",
  "gif",
  "bmp",
  "tiff",
  "avif",
  "public.image",
  "public.png",
  "public.jpeg",
  "public.heic",
  "public.tiff",
];

export function isImageFile(file: File): boolean {
  const type = file.type.toLowerCase();
  if (type.startsWith("image/")) return true;

  const extension = file.name.split(".").pop()?.toLowerCase();
  if (extension && IMAGE_EXTENSIONS.has(extension)) return true;

  // iOS sometimes copies photos with an empty MIME type.
  return file.size > 0 && !type;
}

function isClipboardImageType(type: string): boolean {
  const normalized = type.toLowerCase();
  return CLIPBOARD_IMAGE_HINTS.some((hint) => normalized.includes(hint));
}

function extensionFromType(type: string): string {
  const normalized = type.toLowerCase();
  if (normalized.includes("heic") || normalized.includes("heif")) return "heic";
  if (normalized.includes("png")) return "png";
  if (normalized.includes("webp")) return "webp";
  if (normalized.includes("gif")) return "gif";
  if (normalized.includes("bmp")) return "bmp";
  if (normalized.includes("tiff")) return "tiff";
  return "jpg";
}

function blobToImageFile(blob: Blob, hintType: string): File {
  const type =
    blob.type && blob.type.startsWith("image/")
      ? blob.type
      : isClipboardImageType(hintType)
        ? hintType.startsWith("image/")
          ? hintType
          : `image/${extensionFromType(hintType)}`
        : "image/jpeg";

  return new File([blob], `pasted-card.${extensionFromType(type)}`, { type });
}

export function extractImageFromDataTransfer(
  data: DataTransfer | null
): File | null {
  if (!data) return null;

  if (data.files?.length) {
    for (let i = 0; i < data.files.length; i++) {
      const file = data.files[i];
      if (isImageFile(file)) return file;
    }
  }

  for (let i = 0; i < data.items.length; i++) {
    const item = data.items[i];
    if (item.kind !== "file") continue;

    const file = item.getAsFile();
    if (file && isImageFile(file)) return file;
  }

  return null;
}

export async function readClipboardImage(): Promise<File | null> {
  if (!navigator.clipboard?.read) return null;

  const items = await navigator.clipboard.read();

  for (const item of items) {
    const types = [...item.types].sort((a, b) => {
      const aScore = isClipboardImageType(a) ? 0 : 1;
      const bScore = isClipboardImageType(b) ? 0 : 1;
      return aScore - bScore;
    });

    for (const type of types) {
      if (!isClipboardImageType(type) && type !== "public.data") continue;

      try {
        const blob = await item.getType(type);
        if (!blob || blob.size === 0) continue;

        const mime = blob.type || type;
        if (isClipboardImageType(mime) || isClipboardImageType(type)) {
          return blobToImageFile(blob, mime || type);
        }
      } catch {
        // Try the next clipboard representation.
      }
    }
  }

  return null;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not decode image"));
    image.src = url;
  });
}

export async function normalizeImageForUpload(file: File): Promise<File> {
  const type = file.type.toLowerCase();
  const extension = file.name.split(".").pop()?.toLowerCase() || "";
  const needsConversion =
    !type ||
    type === "application/octet-stream" ||
    type === "image/heic" ||
    type === "image/heif" ||
    extension === "heic" ||
    extension === "heif" ||
    extension === "tiff" ||
    extension === "tif" ||
    extension === "bmp";

  if (!needsConversion && type.startsWith("image/")) {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    let bitmap: ImageBitmap | null = null;

    try {
      bitmap = await createImageBitmap(file);
    } catch {
      bitmap = null;
    }

    if (bitmap) {
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d");
      if (!context) return file;

      context.drawImage(bitmap, 0, 0);
      bitmap.close();

      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, "image/jpeg", 0.92);
      });

      if (blob) {
        return new File([blob], "pasted-card.jpg", { type: "image/jpeg" });
      }
    }

    const image = await loadImage(objectUrl);
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (!context) return file;

    context.drawImage(image, 0, 0);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", 0.92);
    });

    if (blob) {
      return new File([blob], "pasted-card.jpg", { type: "image/jpeg" });
    }
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  return file;
}

export async function prepareImageFile(file: File): Promise<File> {
  if (!isImageFile(file)) {
    throw new Error("Clipboard does not contain a supported image.");
  }

  return normalizeImageForUpload(file);
}
