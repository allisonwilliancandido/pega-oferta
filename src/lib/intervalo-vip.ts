/** Intervalo proprio dos envios VIP no privado (respostas e avisos). Funcoes puras, sem banco. */

export const INTERVALO_VIP_PADRAO = 20;
export const INTERVALO_VIP_MAX = 3600;

/** Aceita numero ou texto; invalido volta ao padrao. 0 = sem espera. Sempre inteiro entre 0 e 3600. */
export function normalizarIntervaloVip(valor: unknown): number {
  const n = typeof valor === "string" && valor.trim() !== "" ? Number(valor) : valor;
  if (typeof n !== "number" || !Number.isFinite(n)) return INTERVALO_VIP_PADRAO;
  return Math.min(INTERVALO_VIP_MAX, Math.max(0, Math.round(n)));
}

/** Valor vindo da tela: true so para um numero inteiro valido entre 0 e 3600. */
export function intervaloVipValido(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isInteger(valor) && valor >= 0 && valor <= INTERVALO_VIP_MAX;
}

/** Segundos que faltam depois do ultimo envio (0 = pode enviar). */
export function segundosQueFaltam(ultimoMs: number, agoraMs: number, intervaloSeg: number): number {
  if (!(intervaloSeg > 0) || !ultimoMs) return 0;
  const falta = intervaloSeg * 1000 - (agoraMs - ultimoMs);
  return falta > 0 ? Math.ceil(falta / 1000) : 0;
}
