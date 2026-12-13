"use client";

import type { KeyboardEvent, PointerEvent } from "react";
import IconCalendar from "../icons/calendar";
import IconCheck from "../icons/check";
import { countChecklist, formatDueDate, getDueStatus, isLightColor, type DueStatus } from "../../lib/kanban";
import type { KanbanCard } from "../../lib/types";

type CardItemProps = {
  card: KanbanCard;
  color?: string | null;
  today: string;
  hidden?: boolean;
  ghost?: boolean;
  onOpen?: (cardId: number) => void;
  onPointerDown?: (event: PointerEvent<HTMLDivElement>, cardId: number) => void;
};

const DUE_CLASS: Record<DueStatus, string> = {
  overdue: "bg-red-500/20 text-red-300",
  soon: "bg-yellow-400/20 text-yellow-200",
  later: "bg-foreground/10 text-foreground/60",
};

type CardTone = "plain" | "dark" | "light";

const TONE_TEXT_CLASS: Record<CardTone, string> = {
  plain: "bg-raised text-foreground",
  dark: "text-white",
  light: "text-black",
};

const TONE_DESCRIPTION_CLASS: Record<CardTone, string> = {
  plain: "text-foreground/55",
  dark: "text-white/75",
  light: "text-black/65",
};

const TONE_BADGE_CLASS: Record<Exclude<CardTone, "plain">, string> = {
  dark: "bg-black/30 text-white/90",
  light: "bg-black/10 text-black/75",
};

function getTone(color: string | null): CardTone {
  if (color === null) {
    return "plain";
  }
  return isLightColor(color) ? "light" : "dark";
}

function cardBorderClass(ghost: boolean, tone: CardTone) {
  if (ghost) {
    return "rotate-2 border-accent shadow-2xl shadow-black/60";
  }
  const hover = tone === "plain" ? "border-edge hover:border-accent/60" : "border-white/10 hover:border-white/40";
  return `cursor-pointer transition-colors ${hover}`;
}

function checklistBadgeClass(done: boolean, tone: CardTone) {
  if (tone !== "plain") {
    return TONE_BADGE_CLASS[tone];
  }
  return done ? "bg-green-500/20 text-green-300" : "bg-foreground/10 text-foreground/60";
}

export default function CardItem({
  card,
  color = card.color,
  today,
  hidden = false,
  ghost = false,
  onOpen,
  onPointerDown,
}: CardItemProps) {
  const checklist = countChecklist(card.checklist);
  const dueStatus = getDueStatus(card.dueDate, today);
  const checklistDone = checklist.total > 0 && checklist.done === checklist.total;
  const tone = getTone(color);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen?.(card.id);
    }
  }

  return (
    <div
      role={ghost ? undefined : "button"}
      tabIndex={ghost ? undefined : 0}
      aria-label={ghost ? undefined : `Open card ${card.title}`}
      data-card-id={ghost ? undefined : card.id}
      data-color={color ?? undefined}
      style={color ? { backgroundColor: color } : undefined}
      onClick={() => onOpen?.(card.id)}
      onKeyDown={handleKeyDown}
      onPointerDown={(event) => onPointerDown?.(event, card.id)}
      onContextMenu={(event) => {
        if (onPointerDown) {
          event.preventDefault();
        }
      }}
      className={`select-none rounded-sm border p-2.5 text-left [-webkit-touch-callout:none] ${
        TONE_TEXT_CLASS[tone]
      } ${hidden ? "hidden" : ""} ${cardBorderClass(ghost, tone)}`}
    >
      <p className="wrap-anywhere font-mono text-xs leading-snug">{card.title}</p>
      {card.description && (
        <p
          className={`mt-1 line-clamp-3 wrap-anywhere whitespace-pre-line font-mono text-[11px] leading-snug ${
            TONE_DESCRIPTION_CLASS[tone]
          }`}
        >
          {card.description}
        </p>
      )}
      {(card.dueDate || checklist.total > 0) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
          {card.dueDate && dueStatus && (
            <span
              data-due={dueStatus}
              className={`flex items-center gap-1 rounded-sm px-1.5 py-0.5 ${
                tone === "plain" ? DUE_CLASS[dueStatus] : TONE_BADGE_CLASS[tone]
              }`}
            >
              <IconCalendar size={10} />
              {formatDueDate(card.dueDate)}
            </span>
          )}
          {checklist.total > 0 && (
            <span
              data-checklist={checklistDone ? "done" : "open"}
              className={`flex items-center gap-1 rounded-sm px-1.5 py-0.5 ${checklistBadgeClass(checklistDone, tone)}`}
            >
              <IconCheck size={10} />
              {checklist.done}/{checklist.total}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
