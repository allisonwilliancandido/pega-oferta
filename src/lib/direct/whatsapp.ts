/** Le do WhatsApp ligado ao pega o numero e o convite de cada grupo, para ninguem precisar copiar na mao. */
import { getDb } from "../db";
import { listarGrupos } from "../grupos";
import { cabecalhosWhatsapp } from "../segredo-interno";
import { conviteValido, whatsappValido } from "./regras";

const WA_URL = (process.env.WHATSAPP_URL || "http://127.0.0.1:4320").replace(/\/+$/, "");
const CHAVE_CFG = "direct_whatsapp";
/** O convite so muda se alguem redefinir o link no grupo. */
const CONVITES_A_CADA = 6 * 3_600_000;
const NUMERO_A_CADA = 10 * 60_000;

export interface DadosWhatsapp {
  numero: string;
  convites: Record<string, string>;
  /** Grupos que nao liberaram o convite na ultima leitura (o numero nao e administrador). */
  sem_convite: string[];
  convites_em: string;
}

export function lerDadosWhatsapp(): DadosWhatsapp {
  const vazio: DadosWhatsapp = { numero: "", convites: {}, sem_convite: [], convites_em: "" };
  const v = (getDb().prepare("SELECT valor FROM configuracoes WHERE chave = ?").get(CHAVE_CFG) as { valor: string } | undefined)?.valor;
  try {
    return { ...vazio, ...(v ? (JSON.parse(v) as Partial<DadosWhatsapp>) : {}) };
  } catch {
    return vazio;
  }
}

function gravar(d: DadosWhatsapp) {
  getDb()
    .prepare("INSERT INTO configuracoes (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor")
    .run(CHAVE_CFG, JSON.stringify(d));
}

const pedir = (caminho: string) => fetch(WA_URL + caminho, { headers: cabecalhosWhatsapp(), cache: "no-store", signal: AbortSignal.timeout(15_000) });

const gruposDoWhatsapp = () => listarGrupos().filter((g) => g.jid.endsWith("@g.us"));

async function ler(forcar: boolean): Promise<void> {
  const res = await pedir("/status");
  const status = (await res.json().catch(() => ({}))) as { estado?: string; numero?: string | null };
  // Desconectado: fica com o que ja sabia, que continua valendo
  if (!res.ok || status.estado !== "conectado") throw new Error("O WhatsApp do pega está desconectado. Conecte e tente de novo.");
  const antes = lerDadosWhatsapp();
  const d: DadosWhatsapp = { ...antes, numero: whatsappValido(status.numero) || antes.numero };

  const grupos = gruposDoWhatsapp();
  const grupoNovo = grupos.some((g) => !antes.convites[g.jid] && !antes.sem_convite.includes(g.jid));
  if (forcar || grupoNovo || Date.now() - (Date.parse(antes.convites_em) || 0) > CONVITES_A_CADA) {
    d.convites = {};
    d.sem_convite = [];
    for (const g of grupos) {
      const qs = new URLSearchParams({ jid: g.jid, ...(g.instancia ? { instancia: g.instancia } : {}) });
      const r = await pedir(`/convite?${qs}`).then((x) => x.json() as Promise<{ link?: string }>).catch(() => null);
      const link = conviteValido(r?.link);
      if (!link) d.sem_convite.push(g.jid);
      // Uma falha de leitura nao invalida o link que ja funcionava
      const fica = link || antes.convites[g.jid];
      if (fica) d.convites[g.jid] = fica;
      // Um de cada vez, com folga, para nao encher o WhatsApp de pedidos
      await new Promise((ok) => setTimeout(ok, 500));
    }
    d.convites_em = new Date().toISOString();
  }
  gravar(d);
}

let lendo: Promise<void> | null = null;
let ultima = 0;

/** Botao da tela: le tudo agora e conta o que deu errado. */
export async function atualizarDoWhatsapp(): Promise<void> {
  await lendo?.catch(() => {});
  lendo = ler(true).finally(() => {
    lendo = null;
  });
  ultima = Date.now();
  return lendo;
}

/** Relogio do servidor: numero a cada 10 minutos; convites a cada 6 horas ou quando entra grupo novo. */
export function manterDadosDoWhatsapp(): void {
  if (lendo || Date.now() - ultima < NUMERO_A_CADA) return;
  ultima = Date.now();
  lendo = ler(false)
    .catch(() => {})
    .finally(() => {
      lendo = null;
    });
}
