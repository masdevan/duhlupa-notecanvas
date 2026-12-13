"use client";

import IconFolder from "../icons/folder";
import IconKanban from "../icons/kanban";
import IconPlus from "../icons/plus";
import IconTrash from "../icons/trash";
import { ICON_BUTTON_CLASS } from "../control-classes";
import { countBoardCards } from "../../lib/kanban";
import type { KanbanBoard } from "../../lib/types";

type BoardListProps = {
  boards: KanbanBoard[];
  onOpen: (boardId: number) => void;
  onCreate: () => void;
  onDelete: (boardId: number) => void;
};

function describeCount(count: number, noun: string): string {
  return count === 1 ? `1 ${noun}` : `${count} ${noun}s`;
}

export default function BoardList({ boards, onOpen, onCreate, onDelete }: BoardListProps) {
  if (boards.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 bg-card px-6 text-center">
        <IconKanban size={32} className="text-foreground/30" />
        <p className="font-mono text-xs text-foreground/50">No boards yet</p>
        <button
          type="button"
          onClick={onCreate}
          className="flex h-8 cursor-pointer items-center gap-1 rounded-sm border border-accent bg-accent px-4 font-mono text-xs text-base transition-colors hover:brightness-110"
        >
          <IconPlus size={12} />
          <span>New board</span>
        </button>
      </div>
    );
  }

  return (
    <div className="editor-scroll min-h-0 flex-1 overflow-y-auto bg-card p-3 pb-16 md:p-4 md:pb-16 [@media(pointer:fine)]:p-3 [@media(pointer:fine)]:pb-16">
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {boards.map((board) => (
          <li
            key={board.id}
            className="flex items-center rounded-sm border border-foreground/15 bg-foreground/[0.05] transition-colors hover:border-accent hover:bg-foreground/[0.08]"
          >
            <button
              type="button"
              aria-label={`Open board ${board.name}`}
              onClick={() => onOpen(board.id)}
              className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 p-3 text-left [@media(pointer:fine)]:min-h-12"
            >
              <IconFolder size={20} className="shrink-0 text-accent" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-mono text-xs text-foreground">
                  {board.name}
                </span>
                <span className="block font-mono text-[11px] text-foreground/40">
                  {describeCount(board.columns.length, "list")}
                  {" · "}
                  {describeCount(countBoardCards(board), "card")}
                </span>
              </span>
            </button>
            <button
              type="button"
              aria-label={`Delete board ${board.name}`}
              onClick={() => onDelete(board.id)}
              className={`${ICON_BUTTON_CLASS} mr-1 text-foreground/40 hover:bg-red-500/10 hover:text-red-400`}
            >
              <IconTrash size={16} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
