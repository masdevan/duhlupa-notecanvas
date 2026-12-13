type IconProps = {
  size?: number;
  className?: string;
};

export default function IconKanban({ size = 16, className }: IconProps) {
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
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M8 7v7" />
      <path d="M12 7v10" />
      <path d="M16 7v4" />
    </svg>
  );
}
