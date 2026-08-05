import { type ReactNode } from "react";

export function Tooltip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="relative group inline-flex">
      {children}
      <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1 whitespace-nowrap
        rounded-card bg-tooltip px-3 py-1.5 text-[13px] text-white opacity-0 group-hover:opacity-100 transition-opacity duration-100 z-50">
        {label}
      </span>
    </span>
  );
}
