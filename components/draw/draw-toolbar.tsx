"use client";

import type { ReactNode } from "react";
import CustomColorInput from "./custom-color-input";
import {
  MODE_TOOLS,
  SHAPE_TOOLS,
  isModeTool,
  isShapeTool,
} from "./draw-tools";
import ToolbarDropdown, { DropdownItem } from "./toolbar-dropdown";
import IconDownload from "../icons/download";
import IconKeyboard from "../icons/keyboard";
import IconMore from "../icons/more";
import IconRedo from "../icons/redo";
import IconTrash from "../icons/trash";
import IconUndo from "../icons/undo";
import type { DrawingTool } from "../../lib/types";

export const DRAW_COLORS = [
  "#f5f5f5",
  "#39bff3",
  "#f87171",
  "#fbbf24",
  "#4ade80",
  "#a78bfa",
  "#f472b6",
] as const;

export const STROKE_WIDTHS = [
  { label: "Thin", value: 2 },
  { label: "Medium", value: 4 },
  { label: "Thick", value: 8 },
] as const;

type DrawToolbarProps = {
  tool: DrawingTool;
  lastModeTool: DrawingTool;
  lastShapeTool: DrawingTool;
  color: string;
  customColors: string[];
  width: number;
  canUndo: boolean;
  canRedo: boolean;
  hasShapes: boolean;
  onToolChange: (tool: DrawingTool) => void;
  onColorChange: (color: string) => void;
  onCustomColor: (color: string) => void;
  onWidthChange: (width: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onExport: () => void;
  onClear: () => void;
  onShowShortcuts: () => void;
};

type ToolbarButtonProps = {
  label: string;
  onClick: () => void;
  disabled: boolean;
  children: ReactNode;
};

type ColorSwatchProps = {
  value: string;
  selected: boolean;
  onPick: (color: string) => void;
};

function ToolbarButton({
  label,
  onClick,
  disabled,
  children,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-sm text-foreground transition-colors hover:bg-tab-active disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent md:h-8 md:w-8"
    >
      {children}
    </button>
  );
}

function ColorSwatch({ value, selected, onPick }: ColorSwatchProps) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={selected}
      aria-label={`Color ${value}`}
      onClick={() => onPick(value)}
      className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-sm hover:bg-tab-active md:h-8 md:w-8"
    >
      <span
        style={{ backgroundColor: value }}
        className={`h-5 w-5 rounded-full border ${
          selected ? "border-foreground ring-2 ring-accent" : "border-edge"
        }`}
      />
    </button>
  );
}

function Divider() {
  return <span className="mx-1 hidden h-5 w-px shrink-0 bg-edge md:block" />;
}

export default function DrawToolbar({
  tool,
  lastModeTool,
  lastShapeTool,
  color,
  customColors,
  width,
  canUndo,
  canRedo,
  hasShapes,
  onToolChange,
  onColorChange,
  onCustomColor,
  onWidthChange,
  onUndo,
  onRedo,
  onExport,
  onClear,
  onShowShortcuts,
}: DrawToolbarProps) {
  const modeActive = isModeTool(tool);
  const shownMode =
    MODE_TOOLS.find((entry) => entry.tool === (modeActive ? tool : lastModeTool)) ??
    MODE_TOOLS[0];
  const ModeIcon = shownMode.icon;
  const shapeActive = isShapeTool(tool);
  const shownShape =
    SHAPE_TOOLS.find(
      (entry) => entry.tool === (shapeActive ? tool : lastShapeTool),
    ) ?? SHAPE_TOOLS[0];
  const ShapeIcon = shownShape.icon;

  return (
    <div className="flex min-h-11 shrink-0 flex-wrap items-center gap-1 border-b border-t border-edge bg-[#0c0c0c] px-2 py-1 md:h-10 md:flex-nowrap md:px-3 md:py-0">
      <ToolbarDropdown label="Tools" active={modeActive} trigger={<ModeIcon />}>
        {(close) => (
          <div className="w-40">
            {MODE_TOOLS.map(({ tool: value, label, shortcut, icon: Icon }) => (
              <DropdownItem
                key={value}
                label={label}
                hint={shortcut}
                selected={tool === value}
                onClick={() => {
                  onToolChange(value);
                  close();
                }}
              >
                <Icon />
              </DropdownItem>
            ))}
          </div>
        )}
      </ToolbarDropdown>
      <ToolbarDropdown
        label="Shapes"
        active={shapeActive}
        trigger={<ShapeIcon />}
      >
        {(close) => (
          <div className="grid w-44 grid-cols-1 gap-0.5 sm:w-[17.5rem] sm:grid-cols-2">
            {SHAPE_TOOLS.map(({ tool: value, label, shortcut, icon: Icon }) => (
              <DropdownItem
                key={value}
                label={label}
                hint={shortcut}
                selected={tool === value}
                onClick={() => {
                  onToolChange(value);
                  close();
                }}
              >
                <Icon />
              </DropdownItem>
            ))}
          </div>
        )}
      </ToolbarDropdown>
      <ToolbarDropdown
        label="Color"
        trigger={
          <span
            style={{ backgroundColor: color }}
            className="h-4 w-4 rounded-full border border-foreground/30"
          />
        }
      >
        {(close) => (
          <div className="grid w-[10.5rem] grid-cols-4 gap-1 p-1 md:w-36">
            {[...DRAW_COLORS, ...customColors].map((value) => (
              <ColorSwatch
                key={value}
                value={value}
                selected={color.toLowerCase() === value}
                onPick={(picked) => {
                  onColorChange(picked);
                  close();
                }}
              />
            ))}
            <CustomColorInput
              value={color}
              onCommit={(picked) => {
                onCustomColor(picked);
                close();
              }}
            />
          </div>
        )}
      </ToolbarDropdown>
      <ToolbarDropdown
        label="Stroke"
        trigger={
          <span
            style={{ height: width }}
            className="w-4 rounded-full bg-current"
          />
        }
      >
        {(close) =>
          STROKE_WIDTHS.map(({ label, value }) => (
            <DropdownItem
              key={value}
              label={label}
              selected={width === value}
              onClick={() => {
                onWidthChange(value);
                close();
              }}
            >
              <span
                style={{ height: value }}
                className="w-4 rounded-full bg-current"
              />
            </DropdownItem>
          ))
        }
      </ToolbarDropdown>
      <Divider />
      <ToolbarButton label="Undo" disabled={!canUndo} onClick={onUndo}>
        <IconUndo />
      </ToolbarButton>
      <ToolbarButton label="Redo" disabled={!canRedo} onClick={onRedo}>
        <IconRedo />
      </ToolbarButton>
      <div className="ml-auto">
        <ToolbarDropdown label="More" align="right" trigger={<IconMore />}>
          {(close) => (
            <>
              <DropdownItem
                label="Export PNG"
                disabled={!hasShapes}
                onClick={() => {
                  onExport();
                  close();
                }}
              >
                <IconDownload />
              </DropdownItem>
              <DropdownItem
                label="Shortcuts"
                onClick={() => {
                  onShowShortcuts();
                  close();
                }}
              >
                <IconKeyboard />
              </DropdownItem>
              <DropdownItem
                label="Clear canvas"
                danger
                disabled={!hasShapes}
                onClick={() => {
                  onClear();
                  close();
                }}
              >
                <IconTrash size={16} />
              </DropdownItem>
            </>
          )}
        </ToolbarDropdown>
      </div>
    </div>
  );
}
