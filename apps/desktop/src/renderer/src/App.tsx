import { useEffect } from "react";
import { Sidebar } from "./components/Sidebar";
import { ChatView } from "./components/ChatView";
import { McpView } from "./components/McpView";
import { SkillsView } from "./components/SkillsView";
import { SettingsView } from "./components/SettingsView";
import { useApp } from "./store";

export default function App() {
  const view = useApp((s) => s.view);
  const loadSettings = useApp((s) => s.loadSettings);
  const refreshSessions = useApp((s) => s.refreshSessions);
  useEffect(() => {
    void loadSettings().then(() => refreshSessions()).catch(() => {});
  }, [loadSettings, refreshSessions]);
  return (
    <div className="flex h-full">
      <Sidebar />
      {view === "mcp" ? <McpView /> : view === "skills" ? <SkillsView /> : view === "settings" ? <SettingsView /> : <ChatView />}
    </div>
  );
}
