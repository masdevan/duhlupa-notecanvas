type IconProps = {
  size?: number;
  className?: string;
};

export default function IconEllipse({ size = 16, className }: IconProps) {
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
      <ellipse cx="12" cy="12" rx="9" ry="7" />
    </svg>
  );
}
