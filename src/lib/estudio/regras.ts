/** Regras puras do Estudio (sem banco e sem tela), testadas em tests/estudio.test.mjs. */
import { CATEGORIAS } from "./dados.ts";
import { LAYOUTS, PRIMEIRO_CONVITE, estadoPadrao, type EstadoArte } from "./motor.ts";

/** Nichos do sistema que cabem em cada categoria do Estudio. A Geral (0) aceita todos. */
export const NICHOS_DA_CATEGORIA: string[][] = [
  [],
  ["beleza"],
  ["bebes", "brinquedos"],
  ["casa", "ferramentas"],
  ["tech", "celulares", "games"],
  ["moda"],
  ["pet"],
  ["auto"],
  ["mercado"],
  ["fitness"],
];

/** Ordem de desempate: um tenis de corrida e "moda" e "fitness"; o mais especifico ganha. */
const PRIORIDADE = [6, 2, 7, 9, 1, 8, 4, 3, 5];

export function categoriaDosNichos(nichos: string | null | undefined): number {
  const lista = (nichos || "").split(",");
  return PRIORIDADE.find((c) => NICHOS_DA_CATEGORIA[c].some((n) => lista.includes(n))) ?? 0;
}

const NOME_LOJA: Record<string, string> = {
  amazon: "na Amazon",
  mercadolivre: "no Mercado Livre",
  shopee: "na Shopee",
  aliexpress: "no AliExpress",
  natura: "na Natura",
  avon: "na Avon",
  magalu: "no Magalu",
};

/** Nome curto para a arte: o titulo da loja vem com marca, modelo, cor e medida, e sairia minusculo. */
export function tituloCurto(titulo: string, max = 30): string {
  const limpo = titulo
    .replace(/[([{].*?[)\]}]/g, " ")
    // Virgula de numero ("1,2L") faz parte do nome
    .split(/\s[-–—|]\s|[;:|]|,(?!\d)/)[0]
    .replace(/\s+/g, " ")
    .trim();
  const palavras = (limpo || titulo.trim()).split(" ");
  let saida = palavras[0].slice(0, max);
  for (const p of palavras.slice(1)) {
    if (`${saida} ${p}`.length > max) break;
    saida += ` ${p}`;
  }
  // Nao termina pendurado em "de", "com", "para"... nem em "guarda" (roupa, chuva, sol)
  return saida.replace(/(\s+(?:de|da|do|das|dos|com|para|p\/|e|em|sem|a|o|por|guarda|\+|&))+$/i, "");
}

const reais = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export interface DadosOferta {
  titulo: string;
  loja: string;
  preco: number;
  preco_antigo: number | null;
  cupom: string;
}

/**
 * Textos da arte a partir da oferta. Os beneficios de exemplo ("Bluetooth 5.3") saem: seriam
 * uma promessa sobre outro produto. Entram so coisas que a oferta diz.
 */
export function textosDaOferta(o: DadosOferta): Pick<EstadoArte, "title" | "line" | "a" | "b" | "c" | "old" | "price"> {
  const loja = NOME_LOJA[o.loja] || "";
  const antigo = o.preco_antigo && o.preco_antigo > o.preco && o.preco > 0 ? o.preco_antigo : 0;
  return {
    title: tituloCurto(o.titulo),
    line: loja ? `Oferta ${loja}` : "Achado do dia",
    a: o.cupom ? `Cupom ${o.cupom}`.slice(0, 32) : "",
    b: antigo ? `Economize R$ ${reais(antigo - o.preco)}` : "",
    c: "",
    old: antigo ? reais(antigo) : "",
    price: o.preco > 0 ? reais(o.preco) : "",
  };
}

// ---------- Story automatico (Outras Redes) ----------

/** Layouts de oferta do Estudio que o story automatico usa, na ordem de LAYOUTS e do rodizio. */
export const MODELOS_ESTUDIO = ["impacto", "ficha", "noturno", "recorte"] as const;
export type ModeloEstudio = (typeof MODELOS_ESTUDIO)[number];
export const ehModeloEstudio = (v: unknown): v is ModeloEstudio => MODELOS_ESTUDIO.includes(v as ModeloEstudio);

/** O modelo depois do ultimo que saiu. Sem historico, comeca do primeiro. */
export function proximoDoRodizio(ultimo: unknown): ModeloEstudio {
  return MODELOS_ESTUDIO[(MODELOS_ESTUDIO.indexOf(ultimo as ModeloEstudio) + 1) % MODELOS_ESTUDIO.length];
}

/**
 * Textos do story automatico. Ninguem confere a arte antes de sair, entao o cupom vai na linha
 * de destaque: e a unica que aparece grande nos quatro modelos, e o preco pode depender dele.
 */
export function textosDoStory(o: DadosOferta) {
  const t = textosDaOferta({ ...o, titulo: o.titulo.replace(/\p{Extended_Pictographic}|\uFE0F/gu, "").trim() || o.titulo });
  return o.cupom ? { ...t, line: `Cupom ${o.cupom}`.slice(0, 40), a: t.line } : { ...t, a: "" };
}

// ---------- Agenda ----------

const HORA = 3_600_000;
export const MAX_REPETIR_HORAS = 24 * 60;

/**
 * Proxima vez de um post recorrente, sempre no futuro: se o servidor ficou desligado, as vezes
 * perdidas nao saem todas juntas. null = nao repete (ou ja passou da data de parar).
 */
export function proximaOcorrencia(atual: number, repetirHoras: number, agora: number, terminaEm = 0): number | null {
  if (!(repetirHoras > 0)) return null;
  const passo = repetirHoras * HORA;
  const pulos = Math.max(1, Math.floor((agora - atual) / passo) + 1);
  const prox = atual + pulos * passo;
  return terminaEm && prox > terminaEm ? null : prox;
}

const LIMITE_TEXTO: Record<string, number> = { twitter: 280, bluesky: 300, threads: 500, mastodon: 500, instagram: 2200 };

/** Corta o texto no limite da rede sem perder o link, que e o que paga a comissao. */
export function caberNaRede(rede: string, texto: string): string {
  const limite = LIMITE_TEXTO[rede] ?? 3000;
  const letras = [...texto];
  if (letras.length <= limite) return texto;
  const link = texto.match(/https?:\/\/\S+/g)?.pop() || "";
  const sobra = limite - link.length - 2;
  if (!link || sobra < 10) return `${letras.slice(0, limite - 1).join("").trimEnd()}…`;
  return `${[...texto.split(link).join("")].slice(0, sobra).join("").trimEnd()}…\n${link}`;
}

// ---------- Validacao do que vem do navegador ou de um arquivo ----------

const TEXTOS = ["title", "line", "a", "b", "c", "old", "price", "cta", "note"] as const;
const COR = /^#[a-f0-9]{6}$/i;
const FOTO = /^(?:data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*|\/api\/fotos\/[a-f0-9]{32}\.(?:jpg|png|webp))?$/;

export function validarEstado(bruto: unknown): EstadoArte | null {
  if (!bruto || typeof bruto !== "object") return null;
  const b = bruto as Record<string, unknown>;
  const e = { ...estadoPadrao(0, 0) };
  for (const k of TEXTOS) {
    const v = b[k] ?? "";
    if (typeof v !== "string" || v.length > 150) return null;
    e[k] = v;
  }
  for (const k of ["accent", "color", "ink"] as const) {
    const v = b[k];
    if (typeof v !== "string" || !COR.test(v)) return null;
    e[k] = v;
  }
  for (const k of ["x", "y", "z", "rot"] as const) {
    const v = b[k];
    if (typeof v !== "number" || !Number.isFinite(v) || Math.abs(v) > 500) return null;
    e[k] = v;
  }
  const img = b.img ?? "";
  if (typeof img !== "string" || !FOTO.test(img)) return null;
  e.img = img;
  return e;
}

export interface ProjetoEstudio {
  category: number;
  layout: number;
  story: boolean;
  states: Record<string, EstadoArte>;
}

/** Projeto salvo aqui ou exportado (JSON) pelo Estudio 4.0. null = arquivo que nao e um projeto. */
export function validarProjeto(bruto: unknown): ProjetoEstudio | null {
  if (!bruto || typeof bruto !== "object") return null;
  const o = bruto as Record<string, unknown>;
  const { category, layout, story, states } = o;
  if (o.version !== 4 || !Number.isInteger(category) || !CATEGORIAS[category as number]) return null;
  if (!Number.isInteger(layout) || !LAYOUTS[layout as number] || typeof story !== "boolean") return null;
  if (!states || typeof states !== "object" || Array.isArray(states)) return null;
  const limpos: Record<string, EstadoArte> = {};
  for (const [k, v] of Object.entries(states)) {
    const e = /^[0-9]-[3-7]$/.test(k) ? validarEstado(v) : null;
    if (!e) return null;
    limpos[k] = e;
  }
  return { category: category as number, layout: layout as number, story, states: limpos };
}

export const ehConvite = (layout: number) => layout >= PRIMEIRO_CONVITE;
