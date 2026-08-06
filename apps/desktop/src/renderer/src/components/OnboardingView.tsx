import { useState } from "react";
import { Globe, KeyRound, ArrowLeft } from "lucide-react";
import { useApp, appStore } from "../store";
import { api } from "../api";
import { MetaGlyph } from "./MetaGlyph";

type Mode = "menu" | "browser" | "key";

export function OnboardingView() {
  const saveSettings = useApp((s) => s.saveSettings);
  const setView = useApp((s) => s.setView);
  const refreshAccount = useApp((s) => s.refreshAccount);
  const [mode, setMode] = useState<Mode>("menu");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function finish() {
    const s = appStore.getState().settings;
    if (s) await saveSettings({ ...s, onboarded: true, provider: "meta" });
    await refreshAccount();
    setView("chat");
  }

  async function loginBrowser() {
    setMode("browser");
    setError(null);
    const r = await api.authLogin();
    if (r.ok) {
      await finish();
    } else {
      setMode("menu");
      setError(r.output ? r.output.split("\n").pop() ?? "Login failed" : "Login cancelled");
    }
  }

  async function submitKey() {
    if (!key.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.authSetKey(key);
      if (r.loggedIn) await finish();
      else setError("Key saved but no credential found — check the key and try again.");
    } catch (e: any) {
      setError(e?.message ?? "Failed to save key");
    } finally {
      setBusy(false);
    }
  }

  const row =
    "w-full flex items-center gap-3.5 px-4 h-[52px] rounded-[14px] border border-divider bg-surface " +
    "hover-fade hover:bg-fill press cursor-pointer text-[15px] font-medium pop-in";

  return (
    <div className="flex-1 h-full grid place-items-center overflow-y-auto relative">
      <div className="h-[52px] absolute top-0 inset-x-0" style={{ WebkitAppRegion: "drag" } as any} />
      <div className="w-full max-w-[400px] px-6 py-10">
        <div className="flex flex-col items-center gap-5 mb-8 pop-in">
          <MetaGlyph size={56} />
          <h1 className="text-[26px] font-medium text-center">Welcome to Muse Code</h1>
          <p className="text-[14px] text-secondary text-center leading-[22px]">
            Sign in with your Meta account to use Meta's models with pay-as-you-go credits.
          </p>
        </div>

        {mode === "browser" ? (
          <div className="rounded-[14px] border border-divider bg-surface px-4 py-5 text-center space-y-3 modal-in">
            <MetaGlyph size={28} active />
            <p className="text-[14px] font-medium">Approve the login in your browser…</p>
            <p className="text-[12px] text-secondary">A Meta login page should have opened. This window continues automatically once you approve.</p>
            <button onClick={() => { void api.authLoginCancel(); setMode("menu"); }}
              className="text-[13px] text-secondary hover-fade hover:text-primary-text cursor-pointer">
              Cancel
            </button>
          </div>
        ) : mode === "key" ? (
          <div className="rounded-[14px] border border-divider bg-surface px-4 py-4 space-y-3 modal-in">
            <button onClick={() => setMode("menu")}
              className="flex items-center gap-1.5 text-[13px] text-secondary hover-fade hover:text-primary-text cursor-pointer">
              <ArrowLeft size={13} strokeWidth={1.5} /> Back
            </button>
            <p className="text-[14px] font-medium">Meta API key</p>
            <input
              type="password" autoFocus placeholder="mk-…" value={key}
              onChange={(e) => setKey(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") void submitKey(); }}
              className="w-full rounded-card bg-fill px-3 h-10 text-[13px] outline-none mono" />
            {error && <p className="text-[12px] text-destructive">{error}</p>}
            <button onClick={() => void submitKey()} disabled={busy || !key.trim()}
              className="w-full h-10 rounded-[12px] bg-[#111112] text-[#F2F4F6] dark:bg-[#F2F4F6] dark:text-[#111112]
                text-[14px] font-medium press cursor-pointer disabled:opacity-40">
              {busy ? "Saving…" : "Continue"}
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <button className={row} style={{ animationDelay: "40ms" }} onClick={() => void loginBrowser()}>
              <Globe size={18} strokeWidth={1.5} className="text-secondary" /> Log in with browser
            </button>
            <button className={row} style={{ animationDelay: "90ms" }} onClick={() => { setMode("key"); setError(null); }}>
              <KeyRound size={18} strokeWidth={1.5} className="text-secondary" /> Use an API key
            </button>
            {error && <p className="text-[12px] text-destructive text-center pt-1">{error}</p>}
          </div>
        )}

        <p className="text-[11px] text-secondary text-center mt-10 leading-[16px]">
          *Muse Code App is an independent client and is not affiliated with or endorsed by Meta.
        </p>
      </div>
    </div>
  );
}
