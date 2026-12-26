/** Rodizio dos envios automaticos. Funcao pura, sem banco. */

/**
 * Quem esta ha mais tempo sem vez vai primeiro (quem nunca enviou, antes de todos).
 * O intervalo global so libera um envio por vez: na ordem fixa, os primeiros da lista
 * ficavam com quase todas as vagas e os ultimos nunca enviavam. Empate mantem a ordem original.
 */
export function ordemDoRodizio<T extends { ultimo_envio: string }>(grupos: T[]): T[] {
  const quando = (g: T) => Date.parse(g.ultimo_envio) || 0;
  return [...grupos].sort((a, b) => quando(a) - quando(b));
}
