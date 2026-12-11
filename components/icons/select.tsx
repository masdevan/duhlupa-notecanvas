type IconProps = {
  size?: number;
  className?: string;
};

export default function IconSelect({ size = 16, className }: IconProps) {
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
      <path d="M4 4l7 17 2.5-7.5L21 11z" />
    </svg>
  );
}
