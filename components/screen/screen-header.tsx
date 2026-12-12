"use client";

import IconArrowLeft from "../icons/arrow-left";
import IconPlus from "../icons/plus";

type ScreenHeaderProps = {
  creating: boolean;
  locked: boolean;
  onCreate: () => void;
  onBack: () => void;
};

export default function ScreenHeader({
  creating,
  locked,
  onCreate,
  onBack,
}: ScreenHeaderProps) {
  return (
    <div className="flex h-9 shrink-0 items-center gap-2 border-b border-t border-edge bg-[#0c0c0c] pl-10 pr-2 md:px-3">
      {creating ? (
        <>
          <button
            type="button"
            aria-label="Back to videos"
            disabled={locked}
            onClick={onBack}
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-sm text-foreground transition-colors hover:bg-tab-active disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <IconArrowLeft />
          </button>
          <h2 className="min-w-0 flex-1 truncate font-mono text-xs text-foreground">
            New recording
          </h2>
        </>
      ) : (
        <>
          <h2 className="min-w-0 flex-1 truncate font-mono text-xs text-foreground/70">
            Videos
          </h2>
          <button
            type="button"
            onClick={onCreate}
            className="flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-sm border border-accent bg-accent px-2 font-mono text-[11px] text-base transition-colors hover:brightness-110"
          >
            <IconPlus size={10} />
            <span>New recording</span>
          </button>
        </>
      )}
    </div>
  );
}
