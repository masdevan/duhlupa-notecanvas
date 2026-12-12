"use client";

import IconArrowLeft from "../icons/arrow-left";
import IconPlus from "../icons/plus";

type ScreenHeaderProps = {
  folderName: string | null;
  creating: boolean;
  locked: boolean;
  onBack: () => void;
  onNewFolder: () => void;
  onCreate: () => void;
};

const ICON_BUTTON_CLASS =
  "flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-sm transition-colors disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent";
const ACTION_CLASS =
  "flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-sm border border-accent bg-accent px-2 font-mono text-[11px] text-base transition-colors hover:brightness-110";

function BackButton({
  label,
  locked,
  onBack,
}: {
  label: string;
  locked: boolean;
  onBack: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={locked}
      onClick={onBack}
      className={`${ICON_BUTTON_CLASS} text-foreground hover:bg-tab-active`}
    >
      <IconArrowLeft />
    </button>
  );
}

export default function ScreenHeader({
  folderName,
  creating,
  locked,
  onBack,
  onNewFolder,
  onCreate,
}: ScreenHeaderProps) {
  return (
    <div className="flex h-9 shrink-0 items-center gap-2 border-b border-t border-edge bg-[#0c0c0c] pl-10 pr-2 md:px-3">
      {creating ? (
        <>
          <BackButton label="Back to videos" locked={locked} onBack={onBack} />
          <h2 className="min-w-0 flex-1 truncate font-mono text-xs text-foreground">
            New recording
          </h2>
        </>
      ) : folderName !== null ? (
        <>
          <BackButton label="Back to folders" locked={locked} onBack={onBack} />
          <h2 className="min-w-0 flex-1 truncate font-mono text-xs text-foreground">
            {folderName}
          </h2>
          <button type="button" onClick={onCreate} className={ACTION_CLASS}>
            <IconPlus size={10} />
            <span>New recording</span>
          </button>
        </>
      ) : (
        <>
          <h2 className="min-w-0 flex-1 truncate font-mono text-xs text-foreground/70">
            Videos
          </h2>
          <button type="button" onClick={onNewFolder} className={ACTION_CLASS}>
            <IconPlus size={10} />
            <span>New folder</span>
          </button>
        </>
      )}
    </div>
  );
}
