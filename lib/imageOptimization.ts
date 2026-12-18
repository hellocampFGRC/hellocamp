// Otimização gratuita de fotografias no browser (canvas nativo, sem serviços pagos).
// Redimensiona, corrige orientação EXIF (createImageBitmap imageOrientation)
// e converte para WebP (fallback JPEG). PNG mantém transparência via WebP;
// SVG/GIF/PDF/documentos passam intactos.

export const MAX_INPUT_BYTES = 25 * 1024 * 1024; // 25 MB
export const DEFAULT_MAX_SIDE = 1600;
export const AVATAR_MAX_SIDE = 800;
export const DEFAULT_QUALITY = 0.8;

export function scaledDimensions(
  width: number,
  height: number,
  maxSide: number
): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width, height };
  const longest = Math.max(width, height);
  if (longest <= maxSide) return { width, height };
  const ratio = maxSide / longest;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

export function isOptimizableImage(type: string): boolean {
  return (
    type.startsWith("image/") &&
    type !== "image/svg+xml" &&
    type !== "image/gif"
  );
}

export function outputName(name: string, mime: string): string {
  const ext = mime === "image/webp" ? "webp" : mime === "image/png" ? "png" : "jpg";
  return `${name.replace(/\.[^/.]+$/, "")}.${ext}`;
}

export function inputTooLargeMessage(isEn: boolean): string {
  return isEn
    ? "Image is too large (max 25 MB). Please choose a smaller photo."
    : "Imagem demasiado grande (máx. 25 MB). Escolhe uma fotografia mais pequena.";
}

export interface OptimizeOptions {
  maxSide?: number;
  quality?: number;
  isEn?: boolean;
}

export async function optimizeImage(
  file: File,
  options: OptimizeOptions = {}
): Promise<File> {
  const maxSide = options.maxSide ?? DEFAULT_MAX_SIDE;
  const quality = options.quality ?? DEFAULT_QUALITY;
  if (!isOptimizableImage(file.type)) return file;
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error(inputTooLargeMessage(!!options.isEn));
  }
  // Já pequena e em WebP: não vale reencodar.
  if (file.type === "image/webp" && file.size <= 350 * 1024) return file;

  try {
    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      bitmap = await createImageBitmap(file);
    }
    const { width, height } = scaledDimensions(bitmap.width, bitmap.height, maxSide);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const toBlob = (mime: string) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, quality));
    // WebP preserva transparência (logos PNG); fallback JPEG.
    let blob = await toBlob("image/webp");
    if (!blob || blob.type !== "image/webp") blob = await toBlob("image/jpeg");
    if (!blob) return file;
    if (blob.size >= file.size && file.size <= 500 * 1024) return file;
    return new File([blob], outputName(file.name, blob.type), {
      type: blob.type,
      lastModified: Date.now(),
    });
  } catch (err) {
    if (err instanceof Error && err.message.includes("25 MB")) throw err;
    return file; // nunca bloquear upload por falha de otimização
  }
}
