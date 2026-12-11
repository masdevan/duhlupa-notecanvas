type IconProps = {
  size?: number;
  className?: string;
};

export default function IconCircle({ size = 16, className }: IconProps) {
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
      <circle cx="12" cy="12" r="8" />
    </svg>
  );
}
