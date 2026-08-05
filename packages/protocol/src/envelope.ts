export interface Envelope {
  schema_version: number;
  id: string;
  stream: { kind: string; id: string };
  sequence: number;
  record_type: string;
  durability: string;
  causation_id?: string;
  payload_type: string;
  payload_schema_version?: number;
  payload: unknown;
}

export function parseEnvelopeLine(line: string): Envelope | null {
  const t = line.trim();
  if (!t || !t.startsWith("{")) return null;
  try {
    const j = JSON.parse(t);
    if (typeof j?.payload_type !== "string" || typeof j?.schema_version !== "number") return null;
    return j as Envelope;
  } catch {
    return null;
  }
}
