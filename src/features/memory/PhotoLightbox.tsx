import { useEffect, useState } from "react";
import { readStoredFile, type StoredFileDto } from "../../shared/api/memory";
import { useT } from "../../shared/i18n/useT";
import { IconDelete } from "../../shared/ui/IconDelete";

type Props = {
  files: StoredFileDto[];
  index: number;
  onClose: () => void;
  onIndexChange: (index: number) => void;
};

function isImage(file: StoredFileDto) {
  return file.kind === "image" || file.mime.startsWith("image/");
}

function isVideo(file: StoredFileDto) {
  return file.kind === "video" || file.mime.startsWith("video/");
}

function isAudio(file: StoredFileDto) {
  return file.kind === "audio" || file.mime.startsWith("audio/");
}

export function PhotoLightbox({ files, index, onClose, onIndexChange }: Props) {
  const t = useT();
  const [src, setSrc] = useState<string | null>(null);
  const current = files[index] ?? null;

  useEffect(() => {
    if (!current) {
      setSrc(null);
      return;
    }
    let alive = true;
    let objectUrl: string | null = null;
    setSrc(null);
    readStoredFile(current.id)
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
  }, [current?.id]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight" && index < files.length - 1) onIndexChange(index + 1);
      if (event.key === "ArrowLeft" && index > 0) onIndexChange(index - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, files.length, onClose, onIndexChange]);

  if (!current) return null;

  return (
    <div className="photo-lightbox" role="dialog" aria-modal="true">
      <button type="button" className="photo-lightbox-backdrop" aria-label={t("memory.closePhoto")} onClick={onClose} />
      <div className="photo-lightbox-stage">
        {!src ? (
          <div className="memory-file-skel is-large" />
        ) : isImage(current) ? (
          <img src={src} alt="" />
        ) : isVideo(current) ? (
          <video src={src} controls autoPlay />
        ) : isAudio(current) ? (
          <audio src={src} controls autoPlay />
        ) : (
          <a className="photo-lightbox-download" href={src} download={current.name}>
            {current.name}
          </a>
        )}
        {files.length > 1 && (
          <div className="photo-lightbox-meta">
            <span>
              {index + 1} / {files.length}
            </span>
          </div>
        )}
      </div>
      {index > 0 && (
        <button
          type="button"
          className="photo-lightbox-nav is-prev"
          aria-label={t("memory.prevPhoto")}
          onClick={() => onIndexChange(index - 1)}
        >
          ‹
        </button>
      )}
      {index < files.length - 1 && (
        <button
          type="button"
          className="photo-lightbox-nav is-next"
          aria-label={t("memory.nextPhoto")}
          onClick={() => onIndexChange(index + 1)}
        >
          ›
        </button>
      )}
      <IconDelete
        className="is-neutral photo-lightbox-close"
        aria-label={t("memory.closePhoto")}
        title={t("memory.closePhoto")}
        onClick={onClose}
      />
    </div>
  );
}
