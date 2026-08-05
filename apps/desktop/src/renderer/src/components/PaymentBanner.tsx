import { useEffect, useState } from "react";
import { useApp } from "../store";
import { api } from "../api";
import { Button } from "./ui/Button";

export function PaymentBanner() {
  const settings = useApp((s) => s.settings);
  const [gated, setGated] = useState<{ actionUrl: string } | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (settings?.provider !== "meta") { setGated(null); return; }
    api.paymentGate()
      .then((g) => setGated(g?.require_payment ? { actionUrl: g.action_url ?? "https://dev.meta.ai" } : null))
      .catch(() => setGated(null));
  }, [settings?.provider]);

  if (!gated || dismissed) return null;
  return (
    <div className="shrink-0 px-4 py-2 bg-tonal-bg text-tonal-text flex items-center gap-3 text-[13px]">
      <span className="font-medium">Finish setting up pay-as-you-go to use Meta models.</span>
      <Button size="sm" onClick={() => void api.openExternal(gated.actionUrl)}>Open billing</Button>
      <button className="ml-auto text-[13px] underline cursor-pointer" onClick={() => setDismissed(true)}>Dismiss</button>
    </div>
  );
}
