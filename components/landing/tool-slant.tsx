import type { ToolId } from "./tools";

const SLANT_SHAPE = "polygon(0 0, 100% 0, 82% 100%, 0 100%)";

export default function ToolSlant({ id }: { id: ToolId }) {
  return (
    <div
      className="absolute inset-y-0 left-0 hidden w-[56%] overflow-hidden bg-surface lg:block"
      style={{ clipPath: SLANT_SHAPE }}
    >
      <img
        data-panel-visual
        src={`/landing/panel/${id}.png`}
        width={800}
        height={880}
        alt=""
        loading="lazy"
        decoding="async"
        draggable={false}
        className="h-full w-full origin-top-left object-cover object-left-top"
      />
    </div>
  );
}
