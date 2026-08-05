// Shape mirrors Meta's /muse-code/models (rows carry provider; catalog has a default).
export function catalogJson(models: Array<{ id: string; name: string }>): unknown {
  return {
    default_model: models[0]?.id,
    rows: models.map((m) => ({ id: m.id, provider: "meta", display_name: m.name })),
  };
}
