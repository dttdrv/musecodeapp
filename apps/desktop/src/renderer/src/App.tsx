import { useEffect } from "react";
import { Sidebar } from "./components/Sidebar";
import { ChatView } from "./components/ChatView";
import { SkillsView } from "./components/SkillsView";
import { SettingsView } from "./components/SettingsView";
import { OnboardingView } from "./components/OnboardingView";
import { useApp, appStore } from "./store";

export default function App() {
  const view = useApp((s) => s.view);
  const theme = useApp((s) => s.settings?.theme ?? "system");
  const loadSettings = useApp((s) => s.loadSettings);
  const refreshSessions = useApp((s) => s.refreshSessions);
  const refreshAccount = useApp((s) => s.refreshAccount);
  const newChat = useApp((s) => s.newChat);

  // .dark drives every token; "system" tracks the OS appearance live.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && mq.matches);
      document.documentElement.classList.toggle("dark", dark);
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);
  useEffect(() => {
    void loadSettings()
      .then(() => Promise.all([refreshSessions(), refreshAccount()]))
      .catch(() => {});
  }, [loadSettings, refreshSessions, refreshAccount]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey && e.shiftKey && e.key.toLowerCase() === "o") {
        e.preventDefault();
        if (appStore.getState().view !== "onboarding") newChat();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [newChat]);

  if (view === "onboarding") {
    return (
      <div className="flex h-full">
        <OnboardingView />
      </div>
    );
  }
  if (view === "settings") {
    return (
      <div className="flex h-full">
        <SettingsView />
      </div>
    );
  }
  return (
    <div className="flex h-full">
      <Sidebar />
      {view === "skills" ? <SkillsView /> : <ChatView />}
    </div>
  );
}
