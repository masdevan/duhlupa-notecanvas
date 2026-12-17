export const MODAL_BACKDROP_CLASS =
  "modal-backdrop fixed inset-0 flex items-center justify-center bg-black/40 backdrop-blur-md";

export const MODAL_PANEL_CLASS =
  "modal-panel w-[calc(100%-2rem)] rounded-sm border border-edge bg-raised p-4 shadow-2xl";

const FIELD_BASE_CLASS =
  "rounded-sm border border-edge bg-base px-3 font-mono text-xs text-foreground caret-accent outline-none placeholder:text-foreground/30 focus:border-accent";

export const FIELD_BOX_CLASS = `h-8 ${FIELD_BASE_CLASS}`;

export const FIELD_CLASS = `${FIELD_BOX_CLASS} w-full`;

export const TEXTAREA_CLASS = `w-full resize-none py-2 ${FIELD_BASE_CLASS}`;

const BUTTON_BASE_CLASS =
  "h-8 cursor-pointer rounded-sm px-3 font-mono text-xs transition-colors";

export const BUTTON_OUTLINE_CLASS = `${BUTTON_BASE_CLASS} border border-edge text-foreground/50 hover:border-accent hover:text-foreground`;

export const BUTTON_PRIMARY_CLASS = `${BUTTON_BASE_CLASS} bg-accent text-base hover:brightness-110`;

export const BUTTON_DANGER_CLASS = `${BUTTON_BASE_CLASS} bg-red-500/80 text-white hover:bg-red-500`;

export const BUTTON_TEXT_CLASS = `${BUTTON_BASE_CLASS} flex items-center gap-1.5`;

export const ICON_BUTTON_CLASS =
  "flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-sm transition-colors";
