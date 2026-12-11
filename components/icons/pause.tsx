type IconProps = {
  size?: number;
  className?: string;
};

export default function IconPause({ size = 16, className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      width={size}
      height={size}
      className={className}
      aria-hidden
    >
      <path d="M8 5v14" />
      <path d="M16 5v14" />
    </svg>
  );
}
