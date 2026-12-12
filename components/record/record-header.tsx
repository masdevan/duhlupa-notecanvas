"use client";

import IconArrowLeft from "../icons/arrow-left";
import IconDownload from "../icons/download";
import IconPlus from "../icons/plus";
import IconTrash from "../icons/trash";

type RecordHeaderProps = {
  folderName: string | null;
  locked: boolean;
  downloadDisabled: boolean;
  onBack: () => void;
  onNewFolder: () => void;
  onDownloadFolder: () => void;
  onDeleteFolder: () => void;
};

export default function RecordHeader({
  folderName,
  locked,
  downloadDisabled,
  onBack,
  onNewFolder,
  onDownloadFolder,
  onDeleteFolder,
}: RecordHeaderProps) {
  return (
    <div className="flex h-9 shrink-0 items-center gap-2 border-b border-t border-edge bg-[#0c0c0c] pl-10 pr-2 md:px-3">
      {folderName === null ? (
        <>
          <h2 className="min-w-0 flex-1 truncate font-mono text-xs text-foreground/70">
            Recordings
          </h2>
          <button
            type="button"
            onClick={onNewFolder}
            className="flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-sm border border-accent bg-accent px-2 font-mono text-[11px] text-base transition-colors hover:brightness-110"
          >
            <IconPlus size={10} />
            <span>New folder</span>
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            aria-label="Back to folders"
            disabled={locked}
            onClick={onBack}
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-sm text-foreground transition-colors hover:bg-tab-active disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <IconArrowLeft />
          </button>
          <h2 className="min-w-0 flex-1 truncate font-mono text-xs text-foreground">
            {folderName}
          </h2>
          <button
            type="button"
            aria-label="Download folder"
            disabled={downloadDisabled}
            onClick={onDownloadFolder}
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-sm text-foreground transition-colors hover:bg-tab-active disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <IconDownload size={16} />
          </button>
          <button
            type="button"
            aria-label="Delete folder"
            disabled={locked}
            onClick={onDeleteFolder}
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-sm text-red-400 transition-colors hover:bg-red-500/10 disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <IconTrash size={16} />
          </button>
        </>
      )}
    </div>
  );
}
