/** Regras puras do "Respondeu, recebeu" (sem banco e sem rede), testadas em tests/direct.test.mjs. */
import crypto from "node:crypto";
import { extrairDesejo, normalizarTexto } from "../casamento.ts";

// ---------- Codigo da arte (K47) ----------

/** Uma letra e dois numeros. Ficam de fora letras que parecem numero e as de modelo comum (Galaxy A15, S23, Moto G84). */
const LETRAS = "HJKNRTUVWY";
export const TOTAL_CODIGOS = LETRAS.length * 90;
const RE_CODIGO = /^[HJKNRTUVWY][1-9]\d$/;

export function normalizarCodigo(v: unknown): string {
  const c = String(v ?? "").trim().replace(/^#/, "").toUpperCase();
  return RE_CODIGO.test(c) ? c : "";
}

/** Sorteia um codigo livre. null = todos em uso (quem chama recicla o mais antigo). */
export function codigoLivre(usados: ReadonlySet<string>, sorteio: () => number = Math.random): string | null {
  const inicio = Math.floor(sorteio() * TOTAL_CODIGOS) % TOTAL_CODIGOS;
  for (let i = 0; i < TOTAL_CODIGOS; i++) {
    const n = (inicio + i) % TOTAL_CODIGOS;
    const c = `${LETRAS[Math.floor(n / 90)]}${10 + (n % 90)}`;
    if (!usados.has(c)) return c;
  }
  return null;
}

// ---------- O que a pessoa quis dizer ----------

export type Pedido =
  | { tipo: "codigo"; codigo: string }
  | { tipo: "quero" }
  /** certeza = false: "tem X?" pode ser conversa, entao so responde se achar. */
  | { tipo: "busca"; produto: string; precoMax: number; certeza: boolean }
  | { tipo: "parar" }
  | { tipo: "nada" };

const RE_QUERO = /^(?:q+u*e+r+o+|qro|kero|link|preco|valor|quanto|comprar?|compro|onde)$/;
const ENFEITE = new Set(
  "eu sim me manda mande envia passa o a os as um uma de do da no na por favor pf pfv pls oi ola bom dia boa tarde noite muito tb tambem ai la aqui codigo cod produto oferta story esse essa este esta isso isto aquele aquela custa e ta esta qual ja agora como faco pra para compra".split(" ")
);
const RE_APONTA = /\b(?:esse|essa|este|esta|isso|isto|aquele|aquela)\b/;

/**
 * Le a mensagem. Na duvida devolve "nada": quem nao pediu oferta e atendido por uma pessoa,
 * e resposta automatica fora de hora incomoda mais do que ajuda.
 */
export function lerPedido(texto: string, noStory: boolean): Pedido {
  const n = normalizarTexto(texto);
  const palavras = n.split(" ").filter(Boolean);
  if (/^(?:parar?|pare|sair|cancelar|stop)$/.test(n)) return { tipo: "parar" };
  const quer = palavras.some((p) => RE_QUERO.test(p));
  const resto = palavras.filter((p) => !RE_QUERO.test(p) && !ENFEITE.has(p));
  if (resto.length === 1 && normalizarCodigo(resto[0])) return { tipo: "codigo", codigo: normalizarCodigo(resto[0]) };

  const semOi = texto.trim().replace(/^(?:oi+|ol[aá]|bom dia|boa tarde|boa noite)\b[\s,!.]*/i, "");
  const temTeto = /\s(?:at[eé]|abaixo de|menos de)\s+(?:R\$\s*)?\d/i.test(semOi);
  const pergunta = semOi.match(/^(?:voc[eê]s?\s+)?(?:tem|t[eê]m|procuro|busco|preciso de)\s+(.+)$/i);
  const desejo =
    extrairDesejo(semOi) || (pergunta ? extrairDesejo(`quero ${pergunta[1]}`) : null) || (temTeto ? extrairDesejo(`quero ${semOi}`) : null);

  if (noStory) {
    // "quero esse tenis" no story fala do produto do story; so vira busca com um teto de preco
    if (desejo && desejo.precoMax > 0 && !RE_APONTA.test(n)) return { tipo: "busca", ...desejo, certeza: true };
    return quer || (texto.includes("?") && resto.length === 0) ? { tipo: "quero" } : { tipo: "nada" };
  }
  if (quer && (resto.length === 0 || RE_APONTA.test(n))) return { tipo: "quero" };
  if (desejo) return { tipo: "busca", ...desejo, certeza: desejo.precoMax > 0 || !/^\s*(?:voc[eê]s?\s+)?t[eê]m\b/i.test(semOi) };
  return { tipo: "nada" };
}

// ---------- De qual story e a resposta ----------

const JANELA_MS = 10 * 60_000;

/** O post nosso mais perto daquele horario (ate 10 minutos). O Instagram e o Buffer dao ids diferentes ao mesmo story. */
export function maisPertoNaHora<T extends { publicado_em: string }>(quando: string, posts: T[]): T | null {
  const alvo = Date.parse(quando);
  if (!Number.isFinite(alvo)) return null;
  let melhor: T | null = null;
  let menor = JANELA_MS;
  for (const p of posts) {
    const d = Math.abs(Date.parse(p.publicado_em) - alvo);
    if (d <= menor) {
      menor = d;
      melhor = p;
    }
  }
  return melhor;
}

// ---------- Mensagens ----------

export interface Botao {
  type: "url";
  title: string;
  url: string;
}
export interface Cartao {
  title: string;
  subtitle?: string;
  imageUrl?: string;
  buttons: Botao[];
}
/** Uma mensagem no formato do POST /v2/messages. */
export type Mensagem = { message: string; buttons?: Botao[] } | { template: { type: "generic"; elements: Cartao[] } };

export function cortar(texto: string, max: number): string {
  const letras = [...texto.replace(/\s+/g, " ").trim()];
  return letras.length <= max ? letras.join("") : `${letras.slice(0, max - 1).join("").trimEnd()}…`;
}

export const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\u00a0/g, " ");

export function botaoUrl(titulo: string, url: string): Botao {
  return { type: "url", title: cortar(titulo, 20), url };
}

export function linhaDePreco(o: { preco: number; preco_antigo: number | null; cupom: string }): string {
  const antigo = o.preco_antigo && o.preco_antigo > o.preco && o.preco > 0 ? ` (antes ${reais(o.preco_antigo)})` : "";
  return cortar([o.preco > 0 ? `${reais(o.preco)}${antigo}` : "Veja o preço", o.cupom ? `cupom ${o.cupom}` : ""].filter(Boolean).join(" · "), 80);
}

/** Convite do grupo do nicho da oferta; sem um, o geral. */
export function grupoDaOferta(
  nichos: string | null | undefined,
  grupos: Array<{ nichos: string[]; link: string; nome: string }>,
  geral: string
): { link: string; titulo: string } | null {
  const lista = (nichos || "").split(",").filter(Boolean);
  // Na ordem dos nichos da oferta, que ja vem do mais para o menos provavel
  for (const n of lista) {
    const g = grupos.find((x) => x.link && x.nichos.includes(n));
    if (g) return { link: g.link, titulo: [...`Grupo ${g.nome}`].length <= 20 ? `Grupo ${g.nome}` : "Grupo do nicho" };
  }
  return geral ? { link: geral, titulo: "Grupo de ofertas" } : null;
}

/** Conversa no WhatsApp com o pedido ja escrito. A pessoa que envia, entao o numero e dela e ela concordou. */
export function linkDoAviso(whatsapp: string, produto: string, precoMax: number): string {
  if (!whatsapp) return "";
  const limpo = produto.replace(/[^\p{L}\p{N}\s-]/gu, " ").replace(/\s+/g, " ").trim();
  const texto = `Quero ${limpo}${precoMax > 0 ? ` até ${Math.floor(precoMax)}` : ""}`;
  return `https://wa.me/${whatsapp}?text=${encodeURIComponent(texto)}`;
}

export function whatsappValido(v: unknown): string {
  const d = String(v ?? "").replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) return `55${d}`;
  return d.length >= 12 && d.length <= 15 ? d : "";
}

export function conviteValido(v: unknown): string {
  const t = String(v ?? "").trim();
  return /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9_-]{10,40}(?:\?\S{0,100})?$/.test(t) ? t : "";
}

// ---------- Assinatura do webhook (Standard Webhooks) ----------

/** Confere que o aviso veio mesmo do Zernio e e recente (5 minutos). */
export function assinaturaConfere(
  cabecalhos: { id: string | null; quando: string | null; assinatura: string | null },
  corpo: string,
  segredo: string,
  agora = Date.now()
): boolean {
  const { id, quando, assinatura } = cabecalhos;
  if (!id || !quando || !assinatura || !segredo.startsWith("whsec_") || !/^\d{1,12}$/.test(quando)) return false;
  if (Math.abs(agora / 1000 - Number(quando)) > 300) return false;
  const chave = Buffer.from(segredo.slice(6), "base64");
  if (chave.length < 16) return false;
  const certa = crypto.createHmac("sha256", chave).update(`${id}.${quando}.${corpo}`).digest();
  return assinatura.split(" ").some((parte) => {
    const [versao, valor] = parte.split(",");
    if (versao !== "v1" || !valor) return false;
    const veio = Buffer.from(valor, "base64");
    return veio.length === certa.length && crypto.timingSafeEqual(veio, certa);
  });
}
