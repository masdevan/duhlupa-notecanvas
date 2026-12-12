"use client";

import IconArrowLeft from "../icons/arrow-left";
import IconPlus from "../icons/plus";

type GalleryToolbarProps = {
  folderName: string | null;
  onBack: () => void;
  onNewFolder: () => void;
  onPick: () => void;
};

const ACTION_CLASS =
  "flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-sm border border-accent bg-accent px-2 font-mono text-[11px] text-base transition-colors hover:brightness-110";

export default function GalleryToolbar({
  folderName,
  onBack,
  onNewFolder,
  onPick,
}: GalleryToolbarProps) {
  return (
    <div className="flex h-9 shrink-0 items-center gap-2 border-b border-t border-edge bg-[#0c0c0c] pl-10 pr-2 md:px-3">
      {folderName === null ? (
        <>
          <h2 className="min-w-0 flex-1 truncate font-mono text-xs text-foreground/70">
            Images
          </h2>
          <button type="button" onClick={onNewFolder} className={ACTION_CLASS}>
            <IconPlus size={10} />
            <span>New folder</span>
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            aria-label="Back to folders"
            onClick={onBack}
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-sm text-foreground transition-colors hover:bg-tab-active"
          >
            <IconArrowLeft />
          </button>
          <h2 className="min-w-0 flex-1 truncate font-mono text-xs text-foreground">
            {folderName}
          </h2>
          <span className="hidden shrink-0 font-mono text-[11px] text-foreground/40 sm:inline">
            or paste with Ctrl+V
          </span>
          <button type="button" onClick={onPick} className={ACTION_CLASS}>
            <IconPlus size={10} />
            <span>Add images</span>
          </button>
        </>
      )}
    </div>
  );
}
