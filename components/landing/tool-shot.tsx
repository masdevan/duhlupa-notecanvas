import { TOOL_SHOTS, type ToolId } from "./tools";

type ToolShotProps = {
  id: ToolId;
  decorative?: boolean;
  eager?: boolean;
  aspectRatio?: string;
};

export default function ToolShot({ id, decorative = false, eager = false, aspectRatio }: ToolShotProps) {
  const shot = TOOL_SHOTS[id];

  return (
    <div
      className="overflow-hidden rounded-lg border border-white/10 bg-surface shadow-2xl shadow-black/60"
      style={aspectRatio ? { aspectRatio } : undefined}
    >
      <img
        src={shot.src}
        width={shot.width}
        height={shot.height}
        alt={decorative ? "" : shot.alt}
        aria-hidden={decorative || undefined}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        draggable={false}
        className={`block w-full ${aspectRatio ? "h-full object-cover object-top" : "h-auto"}`}
      />
    </div>
  );
}
