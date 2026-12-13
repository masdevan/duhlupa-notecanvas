"use client";

import IconArrowLeft from "../icons/arrow-left";
import IconPlus from "../icons/plus";
import IconTrash from "../icons/trash";

type KanbanHeaderProps = {
  boardName: string | null;
  onBack: () => void;
  onNewBoard: () => void;
  onRenameBoard: () => void;
  onDeleteBoard: () => void;
};

export default function KanbanHeader({
  boardName,
  onBack,
  onNewBoard,
  onRenameBoard,
  onDeleteBoard,
}: KanbanHeaderProps) {
  return (
    <div className="flex h-9 shrink-0 items-center gap-2 border-b border-t border-edge bg-[#0c0c0c] pl-10 pr-2 md:px-3">
      {boardName === null ? (
        <>
          <h2 className="min-w-0 flex-1 truncate font-mono text-xs text-foreground/70">
            Boards
          </h2>
          <button
            type="button"
            onClick={onNewBoard}
            className="flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-sm border border-accent bg-accent px-2 font-mono text-[11px] text-base transition-colors hover:brightness-110"
          >
            <IconPlus size={10} />
            <span>New board</span>
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            aria-label="Back to boards"
            onClick={onBack}
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-sm text-foreground transition-colors hover:bg-tab-active"
          >
            <IconArrowLeft />
          </button>
          <button
            type="button"
            aria-label="Rename board"
            onClick={onRenameBoard}
            className="min-w-0 flex-1 cursor-pointer truncate rounded-sm px-1 text-left font-mono text-xs text-foreground transition-colors hover:bg-tab-active"
          >
            {boardName}
          </button>
          <button
            type="button"
            aria-label="Delete board"
            onClick={onDeleteBoard}
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-sm text-red-400 transition-colors hover:bg-red-500/10"
          >
            <IconTrash size={16} />
          </button>
        </>
      )}
    </div>
  );
}
