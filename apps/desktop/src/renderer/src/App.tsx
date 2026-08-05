import { useEffect, useState } from "react";
import { Sidebar } from "./components/Sidebar";
import { ChatView } from "./components/ChatView";
import { SettingsDialog } from "./components/SettingsDialog";
import { useApp } from "./store";

export default function App() {
  const loadSettings = useApp((s) => s.loadSettings);
  const refreshSessions = useApp((s) => s.refreshSessions);
  const [settingsOpen, setSettingsOpen] = useState(false);
  useEffect(() => {
    void loadSettings().then(() => refreshSessions()).catch(() => {});
  }, [loadSettings, refreshSessions]);
  return (
    <div className="flex h-full">
      <Sidebar onOpenSettings={() => setSettingsOpen(true)} />
      <ChatView />
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
