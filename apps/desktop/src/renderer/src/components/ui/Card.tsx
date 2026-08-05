import { type HTMLAttributes } from "react";
import { clsx } from "./clsx";

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={clsx("rounded-card bg-surface border border-divider p-4 shadow-elevated", className)} {...rest} />;
}
