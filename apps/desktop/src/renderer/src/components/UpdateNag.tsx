import { useEffect, useState } from "react";
import type { ChannelInfo } from "@muse/protocol";
import { api } from "../api";
import { Button } from "./ui/Button";

export function UpdateNag() {
  const [info, setInfo] = useState<ChannelInfo | null>(null);
  useEffect(() => {
    api.channelStatus().then(setInfo).catch(() => {});
    const t = setInterval(() => api.channelStatus().then(setInfo).catch(() => {}), 3_600_000);
    return () => clearInterval(t);
  }, []);
  if (!info?.updateAvailable) return null;
  const must = info.urgency === "must_download";
  return (
    <div className={`shrink-0 px-4 py-2 flex items-center gap-3 text-[13px]
      ${must ? "bg-[#FEE4E6] text-[#D31130]" : "bg-fill text-secondary"}`}>
      <span>
        Muse Code CLI {info.version} available (installed {info.installedVersion}).
        {info.notificationText ? ` ${info.notificationText}` : ""}
      </span>
      <Button size="sm" variant={must ? "primary" : "secondary"} onClick={() => void api.checkCliUpdate().then(setInfo)}>
        Update now
      </Button>
    </div>
  );
}
