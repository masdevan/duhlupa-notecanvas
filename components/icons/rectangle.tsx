type IconProps = {
  size?: number;
  className?: string;
};

export default function IconRectangle({ size = 16, className }: IconProps) {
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
      <rect x="3" y="5" width="18" height="14" rx="1" />
    </svg>
  );
}
