"use client";

import IconDownload from "../icons/download";
import IconFolder from "../icons/folder";
import IconPlus from "../icons/plus";
import IconTrash from "../icons/trash";
import type { RecordingFolder } from "../../lib/types";

type FolderListProps = {
  folders: RecordingFolder[];
  recordings: { folderId: number }[];
  noun?: string;
  downloadBusy?: boolean;
  onOpen: (folderId: number) => void;
  onDownload?: (folderId: number) => void;
  onDelete: (folderId: number) => void;
  onCreate: () => void;
};

function describeCount(count: number, noun: string): string {
  return count === 1 ? `1 ${noun}` : `${count} ${noun}s`;
}

export default function FolderList({
  folders,
  recordings,
  noun = "recording",
  downloadBusy = false,
  onOpen,
  onDownload,
  onDelete,
  onCreate,
}: FolderListProps) {
  if (folders.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 bg-card px-6 text-center">
        <IconFolder size={32} className="text-foreground/30" />
        <p className="font-mono text-xs text-foreground/50">No folders yet</p>
        <button
          type="button"
          onClick={onCreate}
          className="flex h-10 cursor-pointer items-center gap-1 rounded-sm border border-accent bg-accent px-4 font-mono text-xs text-base transition-colors hover:brightness-110 [@media(pointer:fine)]:h-8"
        >
          <IconPlus size={12} />
          <span>New folder</span>
        </button>
      </div>
    );
  }

  return (
    <div className="editor-scroll min-h-0 flex-1 overflow-y-auto bg-card p-3 pb-16 md:p-4 md:pb-16 [@media(pointer:fine)]:p-3 [@media(pointer:fine)]:pb-16">
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {folders.map((folder) => {
          const count = recordings.filter(
            (recording) => recording.folderId === folder.id,
          ).length;
          return (
            <li
              key={folder.id}
              className="flex items-center rounded-sm border border-foreground/15 bg-foreground/[0.05] transition-colors hover:border-accent hover:bg-foreground/[0.08]"
            >
              <button
                type="button"
                aria-label={`Open folder ${folder.name}`}
                onClick={() => onOpen(folder.id)}
                className="flex min-h-14 [@media(pointer:fine)]:min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 p-3 text-left"
              >
                <IconFolder size={20} className="shrink-0 text-accent" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-xs text-foreground">
                    {folder.name}
                  </span>
                  <span className="block font-mono text-[11px] text-foreground/40">
                    {describeCount(count, noun)}
                  </span>
                </span>
              </button>
              {onDownload && (
                <button
                  type="button"
                  aria-label={`Download folder ${folder.name}`}
                  disabled={downloadBusy || count === 0}
                  onClick={() => onDownload(folder.id)}
                  className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-sm text-foreground/40 transition-colors hover:bg-foreground/10 hover:text-foreground disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent [@media(pointer:fine)]:h-8 [@media(pointer:fine)]:w-8"
                >
                  <IconDownload size={16} />
                </button>
              )}
              <button
                type="button"
                aria-label={`Delete folder ${folder.name}`}
                onClick={() => onDelete(folder.id)}
                className="mr-1 flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-sm text-foreground/40 transition-colors hover:bg-red-500/10 hover:text-red-400 [@media(pointer:fine)]:h-8 [@media(pointer:fine)]:w-8"
              >
                <IconTrash size={16} />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
