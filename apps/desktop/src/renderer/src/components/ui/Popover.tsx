import { type ReactNode, useEffect, useRef, useState } from "react";
import { clsx } from "./clsx";

export function Popover({ trigger, children, align = "start", side = "down" }: {
  trigger: ReactNode; children: ReactNode; align?: "start" | "end"; side?: "up" | "down";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  return (
    <div ref={ref} className="relative">
      <div onClick={() => setOpen((o) => !o)}>{trigger}</div>
      {open && (
        <div onClick={() => setOpen(false)} className={clsx("absolute z-40 pop-in rounded-card bg-surface border border-divider shadow-elevated p-1 min-w-56",
          side === "up" ? "bottom-full mb-2" : "top-full mt-2",
          align === "end" ? "right-0" : "left-0")}>{children}</div>
      )}
    </div>
  );
}
