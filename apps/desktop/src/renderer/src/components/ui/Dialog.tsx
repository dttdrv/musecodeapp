import { type ReactNode } from "react";

export function Dialog({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center">
      <div className="absolute inset-0 bg-black/40" style={{ transition: "opacity 200ms linear" }} onClick={onClose} />
      <div className="relative modal-in rounded-dialog bg-surface p-6 shadow-persistent max-w-lg w-full max-h-[85vh] overflow-y-auto">{children}</div>
    </div>
  );
}
