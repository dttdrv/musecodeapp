import { clsx } from "./clsx";

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button role="switch" aria-checked={checked} aria-label={label}
      onClick={() => onChange(!checked)}
      className={clsx("w-9 h-5 rounded-full p-0.5 transition-colors duration-100 cursor-pointer",
        checked ? "bg-accent" : "bg-[#8C939B] dark:bg-[#666A72]")}>
      <span className={clsx("block w-4 h-4 rounded-full bg-white transition-transform duration-100",
        checked && "translate-x-4")} />
    </button>
  );
}
