import type { EventEmitter } from "node:events";

/**
 * Quando outro processo do pega (o servico do WhatsApp, o coletor) e parado no meio de um pedido
 * ao painel, o Node solta `Error: aborted` com code ECONNRESET e o Next registra isso como
 * "uncaughtException", o que parece uma queda mas nao derruba nada. Aqui esse caso vira uma
 * linha curta no log. Qualquer outro erro segue para o tratamento original, sem mudanca.
 */
export function ehConexaoInterrompida(err: unknown): boolean {
  const e = err as { code?: unknown; message?: unknown } | null;
  return e?.code === "ECONNRESET" && e?.message === "aborted";
}

const jaAvisados = new WeakSet<object>();
const MARCA = Symbol.for("pega.filtroConexaoInterrompida");
type Ouvinte = ((...args: unknown[]) => unknown) & { [MARCA]?: boolean };

/** Embrulha os ouvintes de uncaughtException que ja existem. Devolve quantos embrulhou. */
export function filtrarConexaoInterrompida(alvo: EventEmitter = process, aviso: (m: string) => void = console.log): number {
  let embrulhados = 0;
  for (const original of alvo.listeners("uncaughtException") as Ouvinte[]) {
    if (original[MARCA]) continue;
    const filtrado: Ouvinte = function (this: unknown, ...args: unknown[]) {
      if (ehConexaoInterrompida(args[0])) {
        // Varios ouvintes recebem o mesmo erro: avisa uma vez so
        if (jaAvisados.has(args[0] as object)) return;
        jaAvisados.add(args[0] as object);
        aviso("[conexao] um servico do pega foi interrompido no meio de um pedido (ECONNRESET). Ignorado: o painel segue no ar.");
        return;
      }
      return original.apply(this, args);
    };
    filtrado[MARCA] = true;
    alvo.removeListener("uncaughtException", original);
    alvo.on("uncaughtException", filtrado);
    embrulhados++;
  }
  return embrulhados;
}

/**
 * O Next registra o ouvinte dele durante a inicializacao, que pode ser depois da instrumentacao:
 * confere de novo por um tempo e embrulha o que aparecer. Nunca instala ouvinte novo sozinho
 * (isso tiraria o comportamento padrao do Node de encerrar em erro de verdade).
 */
export function vigiarConexaoInterrompida(alvo: EventEmitter = process) {
  filtrarConexaoInterrompida(alvo);
  let rodadas = 0;
  const timer = setInterval(() => {
    filtrarConexaoInterrompida(alvo);
    if (++rodadas >= 60) clearInterval(timer);
  }, 2_000);
  timer.unref();
}
