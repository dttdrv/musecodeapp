import { type ButtonHTMLAttributes } from "react";
import { clsx } from "./clsx";

type Variant = "primary" | "secondary" | "tonal" | "ghost";
type Size = "sm" | "md" | "lg";

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] rounded-2xl gap-1.5",
  md: "h-9 px-4 text-[15px] rounded-[18px] gap-1.5",
  lg: "h-11 px-5 text-[15px] rounded-[22px] gap-1.5",
};
const variants: Record<Variant, string> = {
  primary: "bg-accent text-[#F2F4F6] hover:bg-accent-deep",
  secondary: "border border-divider text-primary-text hover:bg-fill",
  tonal: "bg-tonal-bg text-tonal-text hover:opacity-90",
  ghost: "text-link hover:bg-fill",
};

export function Button({ variant = "primary", size = "md", className, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return (
    <button
      className={clsx("inline-flex items-center justify-center font-medium hover-fade press disabled:opacity-40 disabled:pointer-events-none cursor-pointer", sizes[size], variants[variant], className)}
      {...rest}
    />
  );
}
