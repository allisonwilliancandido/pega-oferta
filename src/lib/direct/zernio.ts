/** Zernio (https://docs.zernio.com, API v2): recebe e responde o direct e os comentarios do Instagram. */
import crypto from "node:crypto";
import { getDb } from "../db";
import { lerLinkProprio } from "../link-proprio";
import type { Botao, Mensagem } from "./regras";

const API = "https://api.zernio.com/v2";
const CHAVE_CFG = "zernio";
export const EVENTOS = ["message.received", "comment.received"];

export interface ConfigZernio {
  chave: string;
  conta_id: string;
  conta_nome: string;
  webhook_id: string;
  webhook_url: string;
  segredo: string;
  ligado: boolean;
  /** Responder tambem quem comenta QUERO no feed. */
  comentarios: boolean;
  /** Numero e convites digitados na tela. Vazio = o que foi lido do WhatsApp (ver ./whatsapp). */
  whatsapp: string;
  grupo_geral: string;
  /** Convite de cada grupo da Esteira, pelo JID. */
  convites: Record<string, string>;
  botao_avisar: boolean;
  botao_grupo: boolean;
  /** Problema que impede de responder (chave recusada, conta desconectada). Desliga a chamada na arte. */
  erro: string;
  conferido_em: string;
  teste_em: string;
}

const PADRAO: ConfigZernio = {
  chave: "", conta_id: "", conta_nome: "", webhook_id: "", webhook_url: "", segredo: "", ligado: false, comentarios: true,
  whatsapp: "", grupo_geral: "", convites: {}, botao_avisar: true, botao_grupo: true, erro: "", conferido_em: "", teste_em: "",
};

export function lerZernio(): ConfigZernio {
  const v = (getDb().prepare("SELECT valor FROM configuracoes WHERE chave = ?").get(CHAVE_CFG) as { valor: string } | undefined)?.valor;
  try {
    return { ...PADRAO, ...(v ? (JSON.parse(v) as Partial<ConfigZernio>) : {}) };
  } catch {
    return { ...PADRAO };
  }
}

export function gravarZernio(parcial: Partial<ConfigZernio>): ConfigZernio {
  const c = { ...lerZernio(), ...parcial };
  getDb()
    .prepare("INSERT INTO configuracoes (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor")
    .run(CHAVE_CFG, JSON.stringify(c));
  return c;
}

/** Pronto para responder. Enquanto for falso, a arte nao promete "Responda QUERO". */
export function directAtivo(c = lerZernio()): boolean {
  return Boolean(c.ligado && c.chave && c.conta_id && c.webhook_id && c.segredo && !c.erro);
}

/** Endereco publico do painel, sem barra no fim. */
export function enderecoPublico(): string {
  const url = (process.env.NEXT_PUBLIC_APP_URL || lerLinkProprio().url || "").trim().replace(/\/+$/, "");
  return /^https?:\/\//i.test(url) ? url : "";
}

export class ErroZernio extends Error {
  status: number;
  codigo: string;
  /** Segundos a esperar antes de tentar de novo; 0 = nao adianta repetir. */
  esperar: number;
  constructor(mensagem: string, status: number, codigo: string, esperar: number) {
    super(mensagem);
    this.status = status;
    this.codigo = codigo;
    this.esperar = esperar;
  }
  /** Nada vai funcionar ate a pessoa resolver no Zernio. */
  get fatal() {
    return this.status === 401 || this.codigo === "payment_required" || this.codigo === "reconnect_required";
  }
}

function explicar(status: number, codigo: string, mensagem: string): string {
  if (codigo === "reconnect_required") return "O Instagram pediu para conectar a conta de novo no Zernio.";
  if (status === 401) return "O Zernio recusou a chave. Gere outra e troque aqui.";
  if (status === 402) return "O Zernio pausou a conta por causa do plano ou do pagamento.";
  if (status === 403) return `O Zernio não deu permissão: ${mensagem || "confira o acesso da chave"}`;
  if (status === 429) return "Limite de mensagens atingido por agora.";
  return mensagem || `O Zernio respondeu HTTP ${status}.`;
}

async function chamar<T>(caminho: string, opcoes: { metodo?: string; corpo?: unknown; unico?: string; chave?: string } = {}): Promise<T> {
  const chave = opcoes.chave || lerZernio().chave;
  if (!chave) throw new ErroZernio("Conecte a conta do Zernio primeiro.", 0, "sem_chave", 0);
  let res: Response;
  try {
    res = await fetch(API + caminho, {
      method: opcoes.metodo || "GET",
      headers: {
        Authorization: `Bearer ${chave}`,
        ...(opcoes.corpo !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(opcoes.unico ? { "Idempotency-Key": opcoes.unico } : {}),
      },
      body: opcoes.corpo !== undefined ? JSON.stringify(opcoes.corpo) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new ErroZernio("O Zernio não respondeu.", 0, "sem_resposta", 60);
  }
  const d = (await res.json().catch(() => null)) as (T & { error?: { code?: string; message?: string; retryable?: boolean } }) | null;
  if (res.ok) return d as T;
  const codigo = d?.error?.code || "";
  const repetir = res.status === 429 || (res.status >= 500 && d?.error?.retryable !== false);
  const espera = Math.min(3600, Math.max(30, Number(res.headers.get("retry-after")) || 60));
  throw new ErroZernio(explicar(res.status, codigo, (d?.error?.message || "").slice(0, 200)), res.status, codigo, repetir ? espera : 0);
}

export interface ContaZernio {
  id: string;
  usuario: string;
  nome: string;
  foto: string;
  ok: boolean;
}

export async function contasInstagram(chave?: string): Promise<ContaZernio[]> {
  type Linha = {
    id: string; platform: string; username?: string | null; displayName?: string | null; profilePicture?: string | null;
    isActive?: boolean; isEnabled?: boolean; needsReconnection?: boolean;
  };
  const d = await chamar<{ data: Linha[] }>("/accounts?platform=instagram&limit=100", { chave });
  return (d.data || [])
    .filter((c) => c.platform === "instagram")
    .map((c) => ({
      id: c.id,
      usuario: c.username || "",
      nome: c.displayName || "",
      foto: /^https:\/\//.test(c.profilePicture || "") ? c.profilePicture || "" : "",
      ok: c.isActive !== false && c.isEnabled !== false && !c.needsReconnection,
    }));
}

/** Endereco onde a pessoa entra no Instagram e autoriza o Zernio. */
export async function linkParaConectar(): Promise<string> {
  const d = await chamar<{ data?: { authUrl?: string }; authUrl?: string }>("/connections", {
    metodo: "POST",
    corpo: { platform: "instagram" },
    unico: crypto.randomUUID(),
  });
  const url = d.data?.authUrl || d.authUrl || "";
  if (!/^https:\/\//.test(url)) throw new ErroZernio("O Zernio não devolveu o link. Conecte o Instagram direto no site dele e atualize aqui.", 0, "sem_link", 0);
  return url;
}

async function apagarWebhook(id: string) {
  if (!id) return;
  await chamar(`/webhooks/${encodeURIComponent(id)}`, { metodo: "DELETE" }).catch(() => {});
}

/** Escolhe a conta e cria o aviso (webhook) que o Zernio manda a cada mensagem. */
export async function ligarConta(contaId: string) {
  const conta = (await contasInstagram()).find((c) => c.id === contaId);
  if (!conta) throw new ErroZernio("Essa conta não está mais no Zernio.", 0, "sem_conta", 0);
  const base = enderecoPublico();
  if (!base.startsWith("https://")) throw new ErroZernio("O painel precisa de um endereço público com https para receber as mensagens.", 0, "sem_https", 0);
  const antigo = lerZernio().webhook_id;
  const url = `${base}/api/zernio/webhook`;
  const r = await chamar<{ data?: { id?: string; secret?: string }; id?: string; secret?: string }>("/webhooks", {
    metodo: "POST",
    corpo: { name: "pega-oferta", url, events: EVENTOS, accountIds: [conta.id], isActive: true },
    unico: crypto.randomUUID(),
  });
  const w = r.data || r;
  if (!w.id || !w.secret) throw new ErroZernio("O Zernio criou o aviso sem a senha de conferência. Tente de novo.", 0, "sem_segredo", 0);
  gravarZernio({ conta_id: conta.id, conta_nome: conta.usuario || conta.nome, webhook_id: w.id, webhook_url: url, segredo: w.secret, erro: "", conferido_em: new Date().toISOString(), teste_em: "" });
  if (antigo && antigo !== w.id) await apagarWebhook(antigo);
}

export async function desligarConta() {
  await apagarWebhook(lerZernio().webhook_id);
  gravarZernio({ chave: "", conta_id: "", conta_nome: "", webhook_id: "", webhook_url: "", segredo: "", ligado: false, erro: "", conferido_em: "", teste_em: "" });
}

export async function testarWebhook() {
  const c = lerZernio();
  await chamar(`/webhooks/${encodeURIComponent(c.webhook_id)}/tests`, { metodo: "POST", corpo: {}, unico: crypto.randomUUID() });
}

/** Confere chave, conta e aviso. Guarda o problema para a tela e para a arte. */
export async function conferirZernio(): Promise<ConfigZernio> {
  const c = lerZernio();
  if (!c.chave || !c.conta_id) return c;
  const conferido_em = new Date().toISOString();
  try {
    const [contas, w] = await Promise.all([
      contasInstagram(),
      chamar<{ data?: { isActive?: boolean }; isActive?: boolean }>(`/webhooks/${encodeURIComponent(c.webhook_id)}`),
    ]);
    const conta = contas.find((x) => x.id === c.conta_id);
    const erro = !conta
      ? "O Instagram não está mais conectado no Zernio."
      : !conta.ok
        ? "O Instagram pediu para conectar a conta de novo no Zernio."
        : (w.data || w).isActive === false
          ? "O Zernio pausou os avisos para o pega. Escolha a conta de novo para religar."
          : "";
    return gravarZernio({ erro, conferido_em });
  } catch (e) {
    // Zernio fora do ar por um minuto nao muda a arte: so problema que nao passa sozinho
    if (e instanceof ErroZernio && (e.fatal || e.status === 404)) {
      return gravarZernio({ erro: e.status === 404 ? "O aviso foi apagado no Zernio. Escolha a conta de novo para religar." : e.message, conferido_em });
    }
    return c;
  }
}

export async function enviarMensagem(conversaId: string, mensagem: Mensagem, unico: string) {
  await chamar("/messages", { metodo: "POST", corpo: { conversationId: conversaId, ...mensagem }, unico });
}

/** Resposta no direct para quem comentou. Uma por comentario, ate 7 dias. */
export async function responderComentario(comentarioId: string, texto: string, unico: string, buttons?: Botao[]) {
  await chamar(`/comments/${encodeURIComponent(comentarioId)}/private-replies`, { metodo: "POST", corpo: { text: texto, ...(buttons?.length ? { buttons } : {}) }, unico });
}

export async function storiesNoAr(): Promise<Array<{ id: string; quando: string }>> {
  const d = await chamar<{ data: Array<{ id: string; timestamp?: string | null }> }>(`/accounts/${encodeURIComponent(lerZernio().conta_id)}/stories`);
  return (d.data || []).map((s) => ({ id: s.id, quando: s.timestamp || "" }));
}

export async function postsDoFeed(): Promise<Array<{ id: string; quando: string }>> {
  const d = await chamar<{ data: Array<{ platformPostId: string; publishedAt: string }> }>(`/accounts/${encodeURIComponent(lerZernio().conta_id)}/external-posts?limit=50`);
  return (d.data || []).map((p) => ({ id: p.platformPostId, quando: p.publishedAt }));
}
