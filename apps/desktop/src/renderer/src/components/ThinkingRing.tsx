export function ThinkingRing({ size = 20 }: { size?: number }) {
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      <span className="meta-ring absolute inset-0 rounded-full blur-[6px] opacity-70" />
      <span className="meta-ring absolute inset-0 rounded-full" />
      <span className="absolute inset-[28%] rounded-full bg-surface" />
    </span>
  );
}
