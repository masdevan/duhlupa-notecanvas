type IconProps = {
  size?: number;
  className?: string;
};

export default function IconPen({ size = 16, className }: IconProps) {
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
      <path d="M3 17c3-8 6 4 9-3s6 3 9-6" />
    </svg>
  );
}
