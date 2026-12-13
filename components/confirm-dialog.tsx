"use client";

import {
  BUTTON_DANGER_CLASS,
  BUTTON_OUTLINE_CLASS,
  BUTTON_PRIMARY_CLASS,
  MODAL_BACKDROP_CLASS,
  MODAL_PANEL_CLASS,
} from "./control-classes";

type ConfirmDialogProps = {
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export default function ConfirmDialog({
  message,
  confirmLabel,
  cancelLabel,
  danger,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <div
      onClick={(event) => {
        event.stopPropagation();
        onCancel();
      }}
      className={`${MODAL_BACKDROP_CLASS} z-70`}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className={`${MODAL_PANEL_CLASS} max-w-xs`}
      >
        <p className="font-mono text-xs text-foreground">{message}</p>
        <div className="mt-4 flex gap-2">
          <button
            onClick={onCancel}
            className={`${BUTTON_OUTLINE_CLASS} flex-1`}
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            className={`${danger ? BUTTON_DANGER_CLASS : BUTTON_PRIMARY_CLASS} flex-1`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
