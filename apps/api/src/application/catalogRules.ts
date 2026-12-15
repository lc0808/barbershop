const MIN_COMBO_PARTS = 2;

/**
 * Confere as partes de um combo: vazio = serviço simples; senão, pelo menos 2 serviços distintos, ativos,
 * que não sejam combos nem o próprio serviço.
 */
export function comboIssue(
  parts: readonly string[],
  catalog: readonly { id: string; active: boolean; comboOf: readonly string[] }[],
  selfId?: string,
): 'INVALID_COMBO' | null {
  if (parts.length === 0) return null;
  if (new Set(parts).size !== parts.length || parts.length < MIN_COMBO_PARTS) return 'INVALID_COMBO';
  const valid = parts.every((id) => {
    const part = catalog.find((service) => service.id === id);
    return part !== undefined && id !== selfId && part.active && part.comboOf.length === 0;
  });
  return valid ? null : 'INVALID_COMBO';
}
