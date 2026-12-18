// Otimização gratuita de fotografias no browser (canvas nativo, sem serviços pagos).
// Redimensiona, corrige orientação EXIF (createImageBitmap imageOrientation)
// e converte para WebP (fallback JPEG). PNG mantém transparência via WebP;
// SVG/GIF/PDF/documentos passam intactos.
//
// Sem limite de tamanho por fotografia: ficheiros acima de 25 MB são
// descodificados com redução e comprimidos antes do upload. Só são
// rejeitados formatos inválidos/corrompidos (ou não suportados pelo
// browser, ex.: HEIC fora do Safari), com mensagem clara.

export const DEFAULT_MAX_SIDE = 1600;
export const AVATAR_MAX_SIDE = 800;
export const DEFAULT_QUALITY = 0.8;
/** Acima disto, descodifica já reduzido para poupar memória. */
export const LARGE_FILE_BYTES = 8 * 1024 * 1024;
/** Alvo de tamanho após compressão; acima, baixa qualidade/dimensão. */
export const TARGET_OUTPUT_BYTES = 2 * 1024 * 1024;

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

export function invalidImageMessage(isEn: boolean, name?: string): string {
  const ficheiro = name ? `“${name}”` : isEn ? "This file" : "Este ficheiro";
  return isEn
    ? `${ficheiro} is not a valid image or is corrupted. Please choose a JPG, PNG or WebP photo.`
    : `${ficheiro} não é uma imagem válida ou está corrompido. Escolha uma fotografia JPG, PNG ou WebP.`;
}

export interface OptimizeOptions {
  maxSide?: number;
  quality?: number;
  isEn?: boolean;
}

async function decode(file: File, maxSide: number): Promise<ImageBitmap> {
  // Ficheiros grandes: pedir descodificação já reduzida (memória).
  if (file.size > LARGE_FILE_BYTES) {
    try {
      return await createImageBitmap(file, {
        imageOrientation: "from-image",
        resizeWidth: maxSide,
        resizeQuality: "high",
      });
    } catch {
      // cai para descodificação normal abaixo
    }
  }
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return createImageBitmap(file);
  }
}

async function encode(
  bitmap: ImageBitmap,
  maxSide: number,
  quality: number
): Promise<Blob | null> {
  const { width, height } = scaledDimensions(bitmap.width, bitmap.height, maxSide);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, width, height);
  const toBlob = (mime: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, quality));
  let blob = await toBlob("image/webp");
  if (!blob || blob.type !== "image/webp") blob = await toBlob("image/jpeg");
  return blob;
}

export async function optimizeImage(
  file: File,
  options: OptimizeOptions = {}
): Promise<File> {
  const maxSide = options.maxSide ?? DEFAULT_MAX_SIDE;
  const quality = options.quality ?? DEFAULT_QUALITY;
  if (!isOptimizableImage(file.type)) return file;
  // Já pequena e em WebP: não vale reencodar.
  if (file.type === "image/webp" && file.size <= 350 * 1024) return file;

  let bitmap: ImageBitmap;
  try {
    bitmap = await decode(file, maxSide);
  } catch {
    throw new Error(invalidImageMessage(!!options.isEn, file.name));
  }

  try {
    let blob = await encode(bitmap, maxSide, quality);
    // Compressão progressiva até ficar leve para upload/storage.
    if (blob && blob.size > TARGET_OUTPUT_BYTES) {
      blob = (await encode(bitmap, maxSide, 0.65)) || blob;
    }
    if (blob && blob.size > TARGET_OUTPUT_BYTES) {
      blob = (await encode(bitmap, Math.round(maxSide * 0.8), 0.6)) || blob;
    }
    if (!blob) throw new Error(invalidImageMessage(!!options.isEn, file.name));
    if (blob.size >= file.size && file.size <= 500 * 1024) return file;
    return new File([blob], outputName(file.name, blob.type), {
      type: blob.type,
      lastModified: Date.now(),
    });
  } finally {
    bitmap.close();
  }
}

export interface OptimizeBatchResult {
  files: File[];
  errors: { name: string; message: string }[];
}

/**
 * Otimiza várias fotografias em sequência (não em paralelo: ficheiros
 * grandes em simultâneo esgotam a memória do telemóvel). Uma fotografia
 * inválida não bloqueia as restantes.
 */
export async function optimizeImages(
  files: File[],
  options: OptimizeOptions = {}
): Promise<OptimizeBatchResult> {
  const result: OptimizeBatchResult = { files: [], errors: [] };
  for (const file of files) {
    try {
      result.files.push(await optimizeImage(file, options));
    } catch (err) {
      result.errors.push({
        name: file.name,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }
  return result;
}
