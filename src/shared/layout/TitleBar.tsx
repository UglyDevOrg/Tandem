import { useEffect, useState, type MouseEvent } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useT } from "../i18n/useT";
import { IconPanel } from "../ui/icons";

type TitleBarProps = {
  navCollapsed: boolean;
  onToggleNav: () => void;
};

export function TitleBar({ navCollapsed, onToggleNav }: TitleBarProps) {
  const t = useT();
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    const window = getCurrentWindow();
    let unlisten: (() => void) | undefined;

    window
      .isMaximized()
      .then(setMaximized)
      .catch(() => undefined);

    window
      .onResized(() => {
        window
          .isMaximized()
          .then(setMaximized)
          .catch(() => undefined);
      })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => undefined);

    return () => {
      unlisten?.();
    };
  }, []);

  async function minimize() {
    await getCurrentWindow().minimize();
  }

  async function toggleMaximize() {
    await getCurrentWindow().toggleMaximize();
  }

  async function close() {
    await getCurrentWindow().close();
  }

  function onDragMouseDown(event: MouseEvent<HTMLElement>) {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest(".title-bar-action")) return;
    void getCurrentWindow().startDragging();
  }

  return (
    <header className="title-bar" data-tauri-drag-region onMouseDown={onDragMouseDown}>
      <div className="title-bar-left" data-tauri-drag-region>
        <span className="title-bar-logo-wrap" data-tauri-drag-region>
          <img className="title-bar-logo" src="/logo-mark.png" alt="" width={20} height={20} draggable={false} />
        </span>
        <span className="title-bar-name" data-tauri-drag-region>
          Tandem
        </span>
      </div>
      <div className="title-bar-spacer" data-tauri-drag-region />
      <div className="title-bar-actions">
        <button
          type="button"
          className="title-bar-action"
          title={navCollapsed ? t("title.showPanel") : t("title.hidePanel")}
          aria-label={navCollapsed ? t("title.showPanel") : t("title.hidePanel")}
          onClick={onToggleNav}
        >
          <IconPanel />
        </button>
        <button
          type="button"
          className="title-bar-action"
          title={t("title.minimize")}
          aria-label={t("title.minimize")}
          onClick={minimize}
        >
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2 6h8" />
          </svg>
        </button>
        <button
          type="button"
          className="title-bar-action"
          title={maximized ? t("title.restore") : t("title.maximize")}
          aria-label={maximized ? t("title.restore") : t("title.maximize")}
          onClick={toggleMaximize}
        >
          {maximized ? (
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <path d="M3.5 4.5h5v5h-5zM3.5 4.5V3h5.5v5.5H8" />
            </svg>
          ) : (
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <rect x="2.5" y="2.5" width="7" height="7" rx="0.5" />
            </svg>
          )}
        </button>
        <button
          type="button"
          className="title-bar-action is-close"
          title={t("title.close")}
          aria-label={t("title.close")}
          onClick={close}
        >
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d="M3 3l6 6M9 3L3 9" />
          </svg>
        </button>
      </div>
    </header>
  );
}
