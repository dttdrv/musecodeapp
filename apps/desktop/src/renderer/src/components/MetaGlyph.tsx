// The Meta AI glyph: six-petal asterisk filled with the official AI gradient.
export function MetaGlyph({ size = 24 }: { size?: number }) {
  const id = `mg-${size}`;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-label="Meta AI">
      <defs>
        <linearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FF97E3" />
          <stop offset="18%" stopColor="#D14FE1" />
          <stop offset="45%" stopColor="#7B5CFF" />
          <stop offset="70%" stopColor="#0050E2" />
          <stop offset="88%" stopColor="#00DDF4" />
          <stop offset="100%" stopColor="#23F8CC" />
        </linearGradient>
      </defs>
      <g fill={`url(#${id})`}>
        {[0, 60, 120].map((deg) => (
          <ellipse key={deg} cx="50" cy="50" rx="46" ry="17"
            transform={`rotate(${deg} 50 50)`} />
        ))}
      </g>
    </svg>
  );
}
