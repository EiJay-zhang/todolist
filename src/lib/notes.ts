export type NoteImage = {
  id: string;
  type: string;
};

export type NoteItem = {
  id: string;
  title: string;
  body: string;
  images: NoteImage[];
  updatedAt: string;
};

export type NoteDraftImage = {
  key: string;
  id?: string;
  dataUrl?: string;
  preview: string;
};

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_EDGE = 2560;
export const NOTE_IMAGE_LIMIT = 6;

function normalizeMime(type: string) {
  const mime = type === "image/jpg" ? "image/jpeg" : type.toLowerCase();
  return IMAGE_TYPES.has(mime) ? mime : "";
}

function draftFromDataUrl(dataUrl: string): NoteDraftImage {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    dataUrl,
    preview: dataUrl,
  };
}

function readDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl.startsWith("data:")) {
        reject(new Error("图片不正确"));
        return;
      }
      resolve(dataUrl);
    };
    reader.onerror = () => reject(new Error("图片不正确"));
    reader.readAsDataURL(blob);
  });
}

async function sniffMime(file: File): Promise<string> {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) {
    return "image/jpeg";
  }
  if (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47) {
    return "image/png";
  }
  if (head[0] === 0x47 && head[1] === 0x49 && head[2] === 0x46) {
    return "image/gif";
  }
  if (
    head.length >= 12 &&
    head[0] === 0x52 &&
    head[1] === 0x49 &&
    head[2] === 0x46 &&
    head[3] === 0x46 &&
    head[8] === 0x57 &&
    head[9] === 0x45 &&
    head[10] === 0x42 &&
    head[11] === 0x50
  ) {
    return "image/webp";
  }
  return "";
}

function sourceSize(source: CanvasImageSource) {
  if (source instanceof HTMLImageElement) {
    return { width: source.naturalWidth, height: source.naturalHeight };
  }
  if ("width" in source && "height" in source) {
    const width = Number(source.width);
    const height = Number(source.height);
    if (width > 0 && height > 0) {
      return { width, height };
    }
  }
  return { width: 0, height: 0 };
}

async function decodeImage(file: File): Promise<CanvasImageSource> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      // 有些手机照片只能通过图片元素解码。
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await image.decode();
    return image;
  } catch {
    throw new Error("这张图片无法读取，请换成 JPG 或 PNG");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function release(source: CanvasImageSource) {
  if (typeof ImageBitmap !== "undefined" && source instanceof ImageBitmap) {
    source.close();
  }
}

async function canvasJpeg(source: CanvasImageSource, width: number, height: number, quality: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("图片不正确");
  }
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(source, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) {
    throw new Error("图片不正确");
  }
  return blob;
}

async function compressToJpeg(file: File): Promise<Blob> {
  const source = await decodeImage(file);
  try {
    const { width, height } = sourceSize(source);
    if (!width || !height) {
      throw new Error("这张图片无法读取，请换成 JPG 或 PNG");
    }
    let scale = Math.max(width, height) > MAX_EDGE ? MAX_EDGE / Math.max(width, height) : 1;
    let quality = 0.86;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const blob = await canvasJpeg(
        source,
        Math.max(1, Math.round(width * scale)),
        Math.max(1, Math.round(height * scale)),
        quality,
      );
      if (blob.size <= MAX_IMAGE_BYTES) {
        return blob;
      }
      if (quality > 0.6) {
        quality -= 0.12;
      } else {
        scale *= 0.75;
      }
    }
    throw new Error("图片不能超过 4MB");
  } finally {
    release(source);
  }
}

export async function readNoteFile(file: File): Promise<NoteDraftImage> {
  if (file.size === 0) {
    throw new Error("图片不正确");
  }
  const declared = normalizeMime(file.type);
  const mime = declared || (await sniffMime(file));
  if (mime && file.size <= MAX_IMAGE_BYTES) {
    const typed = file.type === mime ? file : new File([file], file.name || "image", { type: mime });
    return draftFromDataUrl(await readDataUrl(typed));
  }
  return draftFromDataUrl(await readDataUrl(await compressToJpeg(file)));
}

export async function appendNoteImages(
  drafts: NoteDraftImage[],
  files: File[],
): Promise<{ next: NoteDraftImage[]; error: string | null }> {
  const room = NOTE_IMAGE_LIMIT - drafts.length;
  if (room <= 0) {
    return { next: drafts, error: "最多 6 张图片" };
  }
  const added: NoteDraftImage[] = [];
  let error: string | null = null;
  for (const file of files.slice(0, room)) {
    try {
      added.push(await readNoteFile(file));
    } catch (caught) {
      error = caught instanceof Error ? caught.message : "图片不正确";
    }
  }
  if (files.length > room) {
    error = "最多 6 张图片";
  }
  return { next: added.length > 0 ? [...drafts, ...added] : drafts, error };
}

export function noteFilesFromClipboard(data: DataTransfer | null): File[] {
  if (!data) {
    return [];
  }
  const fromItems = Array.from(data.items)
    .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
    .map((item) => item.getAsFile())
    .filter((file): file is File => file !== null);
  if (fromItems.length > 0) {
    return fromItems;
  }
  return Array.from(data.files).filter((file) => file.type.startsWith("image/"));
}

export function noteImagePayload(images: NoteDraftImage[]) {
  return images.map((image) => (image.id && !image.dataUrl ? { id: image.id } : { dataUrl: image.dataUrl }));
}

export function noteHeading(item: { title: string; body: string }) {
  if (item.title) {
    return item.title;
  }
  const line = item.body.split("\n").find((part) => part.trim()) ?? "";
  return line.trim() || "随记";
}

const LINK = /(?:https?:\/\/|www\.)[^\s<>"'，。、；：！？）】]+/gi;
const TRAIL = /[.,;:!?]+$/;

export type NotePart = {
  text: string;
  href?: string;
};

function hrefOf(value: string) {
  const href = value.startsWith("www.") ? `https://${value}` : value;
  try {
    const url = new URL(href);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return url.href;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function splitNoteLinks(text: string): NotePart[] {
  const parts: NotePart[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    const raw = match[0];
    const start = match.index ?? 0;
    const trimmed = raw.replace(TRAIL, "");
    if (!trimmed) {
      last = start + raw.length;
      continue;
    }
    if (start > last) {
      parts.push({ text: text.slice(last, start) });
    }
    const href = hrefOf(trimmed);
    parts.push(href ? { text: trimmed, href } : { text: trimmed });
    if (trimmed.length < raw.length) {
      parts.push({ text: raw.slice(trimmed.length) });
    }
    last = start + raw.length;
  }
  if (last < text.length) {
    parts.push({ text: text.slice(last) });
  }
  return parts;
}
