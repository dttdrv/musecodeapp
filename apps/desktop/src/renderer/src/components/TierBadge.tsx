import { Badge } from "./ui/Badge";
import { useApp } from "../store";

export function TierBadge() {
  const settings = useApp((s) => s.settings);
  if (!settings) return null;
  if (settings.provider === "echo") return <Badge tone="neutral">echo · offline</Badge>;
  if (settings.provider === "openrouter") return <Badge tone="neutral">openrouter · free test</Badge>;
  const contributor = settings.model?.includes("-contributor");
  return contributor
    ? <Badge tone="info">Contributor · helps improve Meta products</Badge>
    : <Badge tone="info">Standard · not used for training</Badge>;
}
