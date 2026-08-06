import logoUrl from "../assets/meta-ai-logo.svg";

// The official Meta AI logo (Wikimedia Commons, Meta_AI_Logo_(2026).svg).
// `active` plays the meta.ai "thinking" orbit: slow rotation + gentle pulse.
export function MetaGlyph({ size = 24, active = false, className = "" }: {
  size?: number;
  active?: boolean;
  className?: string;
}) {
  return (
    <img
      src={logoUrl}
      width={size}
      height={size}
      aria-label="Meta AI"
      draggable={false}
      className={`shrink-0 select-none ${active ? "meta-glyph-active" : ""} ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
