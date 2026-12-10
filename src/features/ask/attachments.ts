import type { ChatAttachment } from "../../shared/api/types";

export type PendingAttachment = {
  id: string;
  kind: "image" | "video" | "audio" | "file" | "folder";
  name: string;
  mime: string;
  data: string;
  encoding?: "base64" | "utf8";
  previewUrl?: string;
};

const MAX_ATTACHMENTS = 40;
const MAX_FILE_BYTES = 80 * 1024 * 1024;
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|bmp|svg|heic)$/i;
const VIDEO_EXT = /\.(mp4|webm|mov|avi|mkv|m4v)$/i;
const AUDIO_EXT = /\.(mp3|wav|ogg|flac|m4a|aac|wma)$/i;

function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function classifyKind(file: File): PendingAttachment["kind"] {
  const mime = (file.type || "").toLowerCase();
  if (mime.startsWith("image/") || IMAGE_EXT.test(file.name)) return "image";
  if (mime.startsWith("video/") || VIDEO_EXT.test(file.name)) return "video";
  if (mime.startsWith("audio/") || AUDIO_EXT.test(file.name)) return "audio";
  return "file";
}

function mimeFor(file: File, kind: PendingAttachment["kind"]) {
  if (file.type) return file.type;
  if (kind === "image") return "image/png";
  if (kind === "video") return "video/mp4";
  if (kind === "audio") return "audio/mpeg";
  return "application/octet-stream";
}

async function fileToPending(file: File, pathName?: string): Promise<PendingAttachment> {
  const name = pathName?.trim() || file.name || "file";
  if (file.size > MAX_FILE_BYTES) {
    throw new Error(`FILE_TOO_LARGE:${name}`);
  }
  const kind = classifyKind(file);
  const buffer = new Uint8Array(await file.arrayBuffer());
  const mime = mimeFor(file, kind);
  const previewUrl =
    kind === "image" || kind === "video" || kind === "audio"
      ? URL.createObjectURL(file)
      : undefined;
  return {
    id: uid(),
    kind,
    name,
    mime,
    data: bytesToBase64(buffer),
    encoding: "base64",
    previewUrl,
  };
}

async function readEntry(entry: FileSystemEntry): Promise<PendingAttachment[]> {
  if (entry.isDirectory) {
    return readDirectoryAsFiles(entry as FileSystemDirectoryEntry);
  }
  if (!entry.isFile) return [];
  const fileEntry = entry as FileSystemFileEntry;
  const file = await new Promise<File>((resolve, reject) => {
    fileEntry.file(resolve, reject);
  });
  return [await fileToPending(file)];
}

async function readDirectoryAsFiles(
  entry: FileSystemDirectoryEntry,
): Promise<PendingAttachment[]> {
  const out: PendingAttachment[] = [];

  async function walk(dir: FileSystemDirectoryEntry, prefix: string) {
    if (out.length >= MAX_ATTACHMENTS) return;
    const reader = dir.createReader();
    const children: FileSystemEntry[] = [];
    for (;;) {
      const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => {
        reader.readEntries(resolve, reject);
      });
      if (batch.length === 0) break;
      children.push(...batch);
    }

    for (const child of children) {
      if (out.length >= MAX_ATTACHMENTS) break;
      if (child.isFile) {
        const fileEntry = child as FileSystemFileEntry;
        const file = await new Promise<File>((resolve, reject) => {
          fileEntry.file(resolve, reject);
        });
        const rel = prefix ? `${prefix}/${file.name}` : file.name;
        out.push(await fileToPending(file, rel));
      } else if (child.isDirectory) {
        const next = prefix ? `${prefix}/${child.name}` : child.name;
        await walk(child as FileSystemDirectoryEntry, next);
      }
    }
  }

  await walk(entry, "");
  return out;
}

export function revokeAttachment(item: PendingAttachment) {
  if (item.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(item.previewUrl);
}

export function pendingFromChat(items: ChatAttachment[]): PendingAttachment[] {
  return items.map((item) => ({
    id: uid(),
    kind: item.kind,
    name: item.name,
    mime: item.mime,
    data: item.data,
    encoding: item.encoding,
    previewUrl:
      item.kind === "image" && item.encoding !== "utf8"
        ? `data:${item.mime};base64,${item.data}`
        : undefined,
  }));
}

export function revokeAll(items: PendingAttachment[]) {
  for (const item of items) revokeAttachment(item);
}

export function toChatAttachments(items: PendingAttachment[]): ChatAttachment[] {
  return items.map((item) => ({
    kind: item.kind,
    name: item.name,
    mime: item.mime,
    data: item.data,
    encoding: item.encoding ?? "base64",
  }));
}

export function displayContent(text: string, items: PendingAttachment[]) {
  const parts: string[] = [];
  if (text.trim()) parts.push(text.trim());
  for (const item of items) {
    if (item.kind === "image") parts.push(`[image: ${item.name}]`);
    else if (item.kind === "video") parts.push(`[video: ${item.name}]`);
    else if (item.kind === "audio") parts.push(`[audio: ${item.name}]`);
    else if (item.kind === "folder") parts.push(`[folder: ${item.name}]`);
    else parts.push(`[file: ${item.name}]`);
  }
  return parts.join("\n\n");
}

export type ParsedUserAttach = {
  kind: "image" | "video" | "audio" | "file" | "folder";
  name: string;
};

export function parseUserContent(content: string): {
  text: string;
  attachments: ParsedUserAttach[];
} {
  const chunks = content.split(/\n\n(?=\[(?:image|video|audio|file|folder): )/);
  const attachments: ParsedUserAttach[] = [];
  const textParts: string[] = [];

  for (const chunk of chunks) {
    const match = chunk.match(/^\[(image|video|audio|file|folder):\s*([^\]]+)\]/);
    if (match) {
      attachments.push({
        kind: match[1] as ParsedUserAttach["kind"],
        name: match[2].trim(),
      });
      continue;
    }
    const trimmed = chunk.trim();
    if (trimmed) textParts.push(trimmed);
  }

  return { text: textParts.join("\n\n"), attachments };
}

export async function collectFromFileList(
  list: FileList | File[],
  currentCount: number,
): Promise<PendingAttachment[]> {
  const files = Array.from(list);
  const room = MAX_ATTACHMENTS - currentCount;
  if (room <= 0) throw new Error("TOO_MANY");
  const slice = files.slice(0, room);
  const out: PendingAttachment[] = [];
  for (const file of slice) {
    out.push(await fileToPending(file));
  }
  return out;
}

export async function collectFromDataTransfer(
  data: DataTransfer,
  currentCount: number,
): Promise<PendingAttachment[]> {
  const room = MAX_ATTACHMENTS - currentCount;
  if (room <= 0) throw new Error("TOO_MANY");

  const items = Array.from(data.items ?? []);
  const entries = items
    .map((item) => item.webkitGetAsEntry?.() ?? null)
    .filter((entry): entry is FileSystemEntry => Boolean(entry));

  if (entries.length > 0) {
    const out: PendingAttachment[] = [];
    for (const entry of entries) {
      if (out.length >= room) break;
      out.push(...(await readEntry(entry)));
    }
    return out.slice(0, room);
  }

  return collectFromFileList(data.files, currentCount);
}

export async function collectFromClipboard(
  event: ClipboardEvent,
  currentCount: number,
): Promise<PendingAttachment[]> {
  const room = MAX_ATTACHMENTS - currentCount;
  if (room <= 0) throw new Error("TOO_MANY");

  const files: File[] = [];
  const items = Array.from(event.clipboardData?.items ?? []);
  for (const item of items) {
    if (item.kind === "file") {
      const file = item.getAsFile();
      if (file) files.push(file);
    }
  }
  if (files.length === 0) return [];
  return collectFromFileList(files, currentCount);
}
