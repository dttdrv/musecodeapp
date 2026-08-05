import { type ReactNode } from "react";
import { clsx } from "./clsx";

const tones = {
  info: "bg-[#DBECFF] text-[#0457CB] dark:bg-[#182849] dark:text-[#78BEFF]",
  success: "bg-[#DAF0D4] text-[#147B29] dark:bg-[#14301A] dark:text-[#3CBC22]",
  critical: "bg-[#FEE4E6] text-[#D31130]",
  neutral: "bg-fill text-secondary",
} as const;

export function Badge({ tone = "neutral", children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return <span className={clsx("inline-flex items-center rounded-[20px] px-2 py-0.5 text-[11px] font-medium", tones[tone])}>{children}</span>;
}
