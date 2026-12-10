import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  attachMemoryFiles,
  deleteMemory,
  listMemory,
  listMemoryFiles,
  readStoredFile,
  renameMemory,
  updateMemoryBody,
  type StoredFileDto,
} from "../../shared/api/memory";
import { notifyMemoryChanged } from "../../shared/api/memoryEvents";
import type { MemoryItem } from "../../shared/api/types";
import type { MessageKey } from "../../shared/i18n/messages";
import { useT } from "../../shared/i18n/useT";
import { IconDelete } from "../../shared/ui/IconDelete";
import { IconFile, IconFolder, IconPaperclip } from "../../shared/ui/icons";
import { ALL_KINDS } from "../ask/graphSettings";
import {
  collectFromFileList,
  type PendingAttachment,
  revokeAll,
  toChatAttachments,
} from "../ask/attachments";
import { useCaptureModal } from "../capture/CaptureModalContext";
import { PhotoLightbox } from "./PhotoLightbox";

function fileKind(file: StoredFileDto) {
  if (file.kind === "image" || file.mime.startsWith("image/")) return "image";
  if (file.kind === "video" || file.mime.startsWith("video/")) return "video";
  if (file.kind === "audio" || file.mime.startsWith("audio/")) return "audio";
  return "file";
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function cleanBody(body: string) {
  return body
    .split(/\n\n+/)
    .map((part) => part.trim())
    .filter(
      (part) =>
        part &&
        !/^\[(photo|image|video|audio|file|folder):\s*.+\]$/i.test(part),
    )
    .join("\n\n");
}

function FileCard({
  file,
  onOpen,
}: {
  file: StoredFileDto;
  onOpen: () => void;
}) {
  const t = useT();
  const kind = fileKind(file);
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    let objectUrl: string | null = null;
    if (kind !== "image" && kind !== "video" && kind !== "audio") {
      setSrc(null);
      return;
    }
    readStoredFile(file.id)
      .then((content) => {
        if (!alive) return;
        const binary = atob(content.data);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
        objectUrl = URL.createObjectURL(new Blob([bytes], { type: content.mime }));
        setSrc(objectUrl);
      })
      .catch(() => {
        if (alive) setSrc(null);
      });
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file.id, file.mime, kind]);

  if (kind === "image") {
    return (
      <li className="memory-file-thumb">
        <button type="button" className="memory-file-card is-image is-clickable" onClick={onOpen}>
          {src ? <img src={src} alt="" /> : <div className="memory-file-skel" />}
        </button>
      </li>
    );
  }

  if (kind === "video") {
    return (
      <li className="memory-file-thumb is-wide">
        <button type="button" className="memory-file-card is-media is-clickable" onClick={onOpen}>
          {src ? <video src={src} muted preload="metadata" /> : <div className="memory-file-skel" />}
          <span>{file.name}</span>
        </button>
      </li>
    );
  }

  if (kind === "audio") {
    return (
      <li className="memory-file-meta">
        <button type="button" className="memory-file-card is-row is-clickable" onClick={onOpen}>
          <IconFile />
          <span className="memory-file-meta-text">
            <strong>{file.name}</strong>
            <em>{formatSize(file.sizeBytes)}</em>
          </span>
        </button>
        {src ? <audio src={src} controls className="memory-audio" /> : null}
      </li>
    );
  }

  return (
    <li className="memory-file-meta">
      <button type="button" className="memory-file-card is-row is-clickable" onClick={onOpen}>
        <IconFile />
        <span className="memory-file-meta-text">
          <strong>{file.name}</strong>
          <em>
            {formatSize(file.sizeBytes)} · {t("memory.openFile")}
          </em>
        </span>
      </button>
    </li>
  );
}

export function MemoryPage() {
  const t = useT();
  const { memoryEpoch, lastCapturedId, bumpMemory } = useCaptureModal();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<MemoryItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(params.get("id"));
  const [files, setFiles] = useState<StoredFileDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [titleDraft, setTitleDraft] = useState("");
  const [bodyDraft, setBodyDraft] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filters = useMemo(
    () =>
      [
        { id: "all", label: t("memory.all") },
        ...ALL_KINDS.map((kind) => ({
          id: kind,
          label: t(`kind.${kind}` as MessageKey),
        })),
      ] as const,
    [t],
  );

  async function reload(preferId?: string | null) {
    try {
      const list = await listMemory(filter === "all" ? undefined : filter);
      setItems(list);
      setError(null);
      setSelectedId((cur) => {
        if (preferId && list.some((item) => item.id === preferId)) return preferId;
        const fromUrl = params.get("id");
        if (fromUrl && list.some((item) => item.id === fromUrl)) return fromUrl;
        if (cur && list.some((item) => item.id === cur)) return cur;
        return list[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  useEffect(() => {
    void reload();
  }, [filter]);

  useEffect(() => {
    if (memoryEpoch === 0) return;
    void reload(lastCapturedId);
  }, [memoryEpoch]);

  useEffect(() => {
    const id = params.get("id");
    if (id) setSelectedId(id);
  }, [params]);

  useEffect(() => {
    if (!selectedId) {
      setFiles([]);
      setLightboxIndex(null);
      setTitleDraft("");
      setBodyDraft("");
      return;
    }
    if (params.get("id") !== selectedId) {
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set("id", selectedId);
        return next;
      }, { replace: true });
    }
    listMemoryFiles(selectedId)
      .then(setFiles)
      .catch(() => setFiles([]));
  }, [selectedId]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.body.toLowerCase().includes(q) ||
        item.kind.toLowerCase().includes(q),
    );
  }, [items, query]);

  const selected = items.find((item) => item.id === selectedId) ?? null;
  const mediaFiles = useMemo(
    () => files.filter((file) => ["image", "video", "audio", "file"].includes(fileKind(file))),
    [files],
  );

  useEffect(() => {
    setTitleDraft(selected?.title ?? "");
    setBodyDraft(selected ? cleanBody(selected.body) : "");
  }, [selected?.id, selected?.title, selected?.body]);

  async function onDelete(id: string) {
    if (busyId) return;
    setBusyId(id);
    setError(null);
    try {
      await deleteMemory(id);
      bumpMemory();
      notifyMemoryChanged();
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  }

  async function commitTitle() {
    if (!selected || busyId) return;
    const next = titleDraft.trim();
    if (!next) {
      setTitleDraft(selected.title);
      setError(t("memory.titleEmpty"));
      return;
    }
    if (next === selected.title) return;
    setBusyId(selected.id);
    setError(null);
    try {
      const updated = await renameMemory(selected.id, next);
      setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setTitleDraft(updated.title);
      bumpMemory(updated.id);
      notifyMemoryChanged();
    } catch (err) {
      setTitleDraft(selected.title);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  }

  async function commitBody() {
    if (!selected || busyId) return;
    const next = bodyDraft;
    const current = cleanBody(selected.body);
    if (next === current) return;
    setBusyId(selected.id);
    setError(null);
    try {
      const updated = await updateMemoryBody(selected.id, next);
      setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setBodyDraft(cleanBody(updated.body));
      bumpMemory(updated.id);
      notifyMemoryChanged();
    } catch (err) {
      setBodyDraft(current);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  }

  async function onAddFiles(list: FileList | null) {
    if (!selected || busyId || !list || list.length === 0) return;
    setBusyId(selected.id);
    setError(null);
    let pending: PendingAttachment[] = [];
    try {
      pending = await collectFromFileList(list, files.length);
      if (pending.length === 0) return;
      await attachMemoryFiles(selected.id, toChatAttachments(pending));
      const nextFiles = await listMemoryFiles(selected.id);
      setFiles(nextFiles);
      bumpMemory(selected.id);
      notifyMemoryChanged();
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (raw === "TOO_MANY") setError(t("ask.attachTooMany"));
      else if (raw.startsWith("IMAGE_TOO_LARGE:")) setError(t("ask.attachImageTooLarge"));
      else if (raw.startsWith("FILE_TOO_LARGE:")) setError(t("ask.attachFileTooLarge"));
      else setError(raw);
    } finally {
      revokeAll(pending);
      setBusyId(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  return (
    <section className="memory-page">
      <header className="memory-top">
        <div>
          <h1>{t("memory.title")}</h1>
          <p>{t("memory.subtitle")}</p>
        </div>
        <div className="filters" role="group" aria-label={t("memory.filters")}>
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={filter === item.id}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <div className="memory-library">
        <aside className="memory-side">
          <input
            className="memory-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("memory.search")}
          />

          {error && <p className="ask-error memory-side-error">{error}</p>}

          <nav className="memory-nav" aria-label={t("memory.title")}>
            {visible.map((item) => (
              <button
                type="button"
                className={`memory-nav-btn${item.id === selectedId ? " is-active" : ""}`}
                key={item.id}
                onClick={() => setSelectedId(item.id)}
              >
                <IconFolder />
                <span>{item.title}</span>
              </button>
            ))}
            {!error && visible.length === 0 && <p className="empty">{t("memory.empty")}</p>}
          </nav>
        </aside>

        <div className="memory-main" aria-label={t("memory.detail")}>
          {selected ? (
            <>
              <div className="memory-main-top">
                <input
                  className="memory-title-input"
                  value={titleDraft}
                  aria-label={t("memory.rename")}
                  disabled={busyId === selected.id}
                  onChange={(event) => setTitleDraft(event.target.value)}
                  onBlur={() => {
                    void commitTitle();
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      (event.target as HTMLInputElement).blur();
                    }
                    if (event.key === "Escape") {
                      setTitleDraft(selected.title);
                      (event.target as HTMLInputElement).blur();
                    }
                  }}
                />
                <div className="memory-main-actions">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    hidden
                    onChange={(event) => onAddFiles(event.target.files)}
                  />
                  <button
                    type="button"
                    className="memory-add-btn"
                    aria-label={t("memory.addFiles")}
                    title={t("memory.addFiles")}
                    disabled={busyId === selected.id}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <IconPaperclip />
                  </button>
                  <IconDelete
                    className="is-neutral"
                    aria-label={t("memory.delete")}
                    title={t("memory.delete")}
                    disabled={busyId === selected.id}
                    onClick={() => onDelete(selected.id)}
                  />
                </div>
              </div>
              <div className="memory-main-body">
                <label className="memory-note">
                  <span>{t("memory.note")}</span>
                  <textarea
                    value={bodyDraft}
                    placeholder={t("memory.noteHint")}
                    disabled={busyId === selected.id}
                    rows={5}
                    onChange={(event) => setBodyDraft(event.target.value)}
                    onBlur={() => {
                      void commitBody();
                    }}
                  />
                </label>

                {files.length > 0 && (
                  <div className="memory-files">
                    <ul>
                      {files.map((file) => {
                        const mediaIndex = mediaFiles.findIndex((item) => item.id === file.id);
                        return (
                          <FileCard
                            key={file.id}
                            file={file}
                            onOpen={() => {
                              if (mediaIndex >= 0) setLightboxIndex(mediaIndex);
                            }}
                          />
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="memory-main-body">
              <p className="empty">{t("memory.pick")}</p>
            </div>
          )}
        </div>
      </div>

      {lightboxIndex != null && mediaFiles.length > 0 && (
        <PhotoLightbox
          files={mediaFiles}
          index={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onIndexChange={setLightboxIndex}
        />
      )}
    </section>
  );
}
