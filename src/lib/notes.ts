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
export const NOTE_IMAGE_LIMIT = 6;

export function readNoteFile(file: File): Promise<NoteDraftImage> {
  const type = file.type === "image/jpg" ? "image/jpeg" : file.type;
  if (!IMAGE_TYPES.has(type)) {
    return Promise.reject(new Error("只能添加 JPG、PNG、GIF 或 WebP"));
  }
  if (file.size > 4 * 1024 * 1024) {
    return Promise.reject(new Error("图片不能超过 4MB"));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl.startsWith("data:")) {
        reject(new Error("图片不正确"));
        return;
      }
      resolve({
        key: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        dataUrl,
        preview: dataUrl,
      });
    };
    reader.onerror = () => reject(new Error("图片不正确"));
    reader.readAsDataURL(file);
  });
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
