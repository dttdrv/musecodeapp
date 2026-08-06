import type { ReactNode } from "react";

export function EmptyState({ composer }: { composer: ReactNode }) {
  return (
    <div className="flex-1 grid place-items-center overflow-y-auto">
      <div className="w-full max-w-[768px] px-4 space-y-7 py-8 pop-in">
        <h1 className="text-[30px] font-normal text-center">What can I do for you?</h1>
        {composer}
      </div>
    </div>
  );
}
