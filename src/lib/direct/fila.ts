/** Mensagens que chegam do Zernio: guarda, responde uma por pessoa de cada vez e tenta de novo o que falhou. */
import { emModoTeste } from "../disparador";
import { dbCodigos, contarNoPost, ligarMidias, postDaMidia, type PostComCodigo } from "./codigos";
import { montarResposta, montarRespostaDeComentario, type Resposta } from "./respostas";
import { cortar, lerPedido, type Mensagem } from "./regras";
import { manterDadosDoWhatsapp } from "./whatsapp";
import {
  ErroZernio, conferirZernio, directAtivo, enviarMensagem, gravarZernio, lerZernio, postsDoFeed, responderComentario, storiesNoAr,
} from "./zernio";

/** Uma pessoa nao recebe mais que isso por hora: protege de brincadeira e de dois robos conversando. */
const MAX_POR_HORA = 12;
const TENTATIVAS = 5;
/** A janela de resposta do Instagram e de 24 h. */
const VALIDADE_MS = 23 * 3_600_000;

export interface EventoDirect {
  id: string;
  tipo: "mensagem" | "comentario";
  conversa: string;
  usuario: string;
  texto: string;
  /** Id do story respondido ou do post comentado. */
  midia_id: string;
  no_story: number;
  status: "pendente" | "respondido" | "simulado" | "ignorado" | "erro";
  pedido: string;
  resumo: string;
  oferta_id: string;
  codigo: string;
  tentativas: number;
  proxima_em: string;
  criado_em: string;
}

let pronto = false;
export function dbDirect() {
  const d = dbCodigos();
  if (!pronto) {
    d.exec(`
      CREATE TABLE IF NOT EXISTS direct_eventos (
        id TEXT PRIMARY KEY,
        tipo TEXT NOT NULL,
        conversa TEXT NOT NULL,
        usuario TEXT NOT NULL DEFAULT '',
        texto TEXT NOT NULL DEFAULT '',
        midia_id TEXT NOT NULL DEFAULT '',
        no_story INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'pendente',
        pedido TEXT NOT NULL DEFAULT '',
        resumo TEXT NOT NULL DEFAULT '',
        oferta_id TEXT NOT NULL DEFAULT '',
        codigo TEXT NOT NULL DEFAULT '',
        tentativas INTEGER NOT NULL DEFAULT 0,
        proxima_em TEXT NOT NULL DEFAULT '',
        criado_em TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_direct_status ON direct_eventos(status, proxima_em);
      CREATE INDEX IF NOT EXISTS idx_direct_conversa ON direct_eventos(conversa, criado_em);
      CREATE TABLE IF NOT EXISTS direct_pessoas (
        conversa TEXT PRIMARY KEY,
        parado INTEGER NOT NULL DEFAULT 0,
        apresentado_em TEXT NOT NULL DEFAULT ''
      );
    `);
    pronto = true;
  }
  return d;
}

const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const txt = (v: unknown, max = 300) => (typeof v === "string" ? v.slice(0, max) : "");

/** Guarda o evento ja conferido. Devolve false se for repetido ou se nao interessar. */
export function receberEvento(evento: unknown): boolean {
  const e = obj(evento);
  const d = obj(e.data);
  const o = obj(d.object);
  if (e.test === true || e.type === "webhook.test") {
    gravarZernio({ teste_em: new Date().toISOString() });
    return false;
  }
  const id = txt(e.id, 100);
  const conta = lerZernio().conta_id;
  if (!id || !conta || txt(obj(d.account).id) !== conta) return false;
  const agora = new Date().toISOString();
  const gravar = (tipo: string, conversa: string, usuario: string, texto: string, midia: string, noStory: boolean) =>
    Number(
      dbDirect()
        .prepare("INSERT OR IGNORE INTO direct_eventos (id, tipo, conversa, usuario, texto, midia_id, no_story, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .run(id, tipo, conversa, usuario, texto, midia, noStory ? 1 : 0, agora).changes
    ) > 0;

  if (e.type === "message.received") {
    const conversa = txt(obj(d.conversation).id) || txt(o.conversationId);
    if (o.direction !== "incoming" || !conversa) return false;
    const story = obj(o.storyReply);
    const noStory = Boolean(o.storyReply);
    return gravar("mensagem", conversa, txt(obj(d.sender).username, 60), txt(o.message, 500), txt(story.storyId, 100), noStory);
  }
  if (e.type === "comment.received") {
    const de = obj(o.from);
    const comentario = txt(o.id);
    if (!comentario || de.isOwner === true || !lerZernio().comentarios) return false;
    // O id do comentario faz as vezes da conversa: cada um da direito a uma resposta
    return gravar("comentario", comentario, txt(de.username, 60), txt(o.message, 500), txt(obj(d.post).platformPostId, 100), false);
  }
  return false;
}

async function acharPost(e: EventoDirect): Promise<PostComCodigo | null> {
  if (!e.midia_id) return null;
  const ja = postDaMidia(e.midia_id);
  if (ja) return ja;
  if (e.tipo === "comentario") ligarMidias("feed", await postsDoFeed());
  else ligarMidias("story", await storiesNoAr());
  return postDaMidia(e.midia_id);
}

async function enviar(e: EventoDirect, m: Mensagem, passo: number) {
  const unico = `pega-${e.id}-${passo}`;
  if (e.tipo === "comentario") return "message" in m ? responderComentario(e.conversa, m.message, unico) : undefined;
  try {
    await enviarMensagem(e.conversa, m, unico);
  } catch (erro) {
    // Cartao recusado (foto, formato): manda o mesmo em texto. Falha passageira continua sendo falha
    if (!("template" in m) || !(erro instanceof ErroZernio) || erro.fatal || erro.esperar || erro.status !== 400) throw erro;
    const texto = m.template.elements.map((c) => `${c.title}\n${c.subtitle || ""}\n${c.buttons[0].url}`).join("\n\n");
    await enviarMensagem(e.conversa, { message: cortarLinhas(texto, 1000) }, `${unico}-texto`);
  }
}

/** Corta por blocos inteiros, para nunca partir um link. */
function cortarLinhas(texto: string, max: number): string {
  let saida = "";
  for (const bloco of texto.split("\n\n")) {
    if (saida && saida.length + bloco.length + 2 > max) break;
    saida += (saida ? "\n\n" : "") + bloco;
  }
  return saida;
}

function terminar(e: EventoDirect, status: EventoDirect["status"], r: Partial<Resposta>) {
  dbDirect()
    .prepare("UPDATE direct_eventos SET status = ?, pedido = ?, resumo = ?, oferta_id = ?, codigo = ? WHERE id = ?")
    .run(status, r.pedido || "", cortar(r.resumo || "", 200), r.oferta_id || "", r.codigo || "", e.id);
}

async function atender(e: EventoDirect) {
  const d = dbDirect();
  const pessoa = d.prepare("SELECT parado, apresentado_em FROM direct_pessoas WHERE conversa = ?").get(e.conversa) as { parado: number; apresentado_em: string } | undefined;
  try {
    if (Date.now() - Date.parse(e.criado_em) > VALIDADE_MS) return terminar(e, "erro", { resumo: "Passou da janela de 24 horas do Instagram." });
    const comentario = e.tipo === "comentario";
    const pedido = lerPedido(e.texto, comentario || e.no_story === 1);
    if (pedido.tipo === "nada") return terminar(e, "ignorado", { pedido: "nada", resumo: "Não é pedido de oferta: fica para você responder." });
    // Quem mandou PARAR so volta se pedir de novo com QUERO ou um codigo
    if (pessoa?.parado && pedido.tipo !== "quero" && pedido.tipo !== "codigo") return terminar(e, "ignorado", { pedido: pedido.tipo, resumo: "A pessoa pediu para não receber respostas automáticas." });
    const hora = new Date(Date.now() - 3_600_000).toISOString();
    const { n } = d.prepare("SELECT COUNT(*) AS n FROM direct_eventos WHERE conversa = ? AND status IN ('respondido', 'simulado') AND criado_em >= ?").get(e.conversa, hora) as { n: number };
    if (n >= MAX_POR_HORA) return terminar(e, "ignorado", { pedido: pedido.tipo, resumo: `Mais de ${MAX_POR_HORA} respostas em uma hora para a mesma pessoa.` });

    const teste = emModoTeste();
    const post = pedido.tipo === "quero" ? await acharPost(e) : null;
    const r = comentario
      ? montarRespostaDeComentario(e.texto, post)
      : montarResposta({ texto: e.texto, no_story: e.no_story === 1, post, primeira_vez: !pessoa?.apresentado_em });
    if (!r.mensagens.length) return terminar(e, "ignorado", r);
    if (teste) return terminar(e, "simulado", { ...r, resumo: `Modo teste, nada foi enviado. ${r.resumo}` });

    for (let i = 0; i < r.mensagens.length; i++) await enviar(e, r.mensagens[i], i);
    if (!comentario) {
      d.prepare(
        "INSERT INTO direct_pessoas (conversa, parado, apresentado_em) VALUES (?, ?, ?) ON CONFLICT(conversa) DO UPDATE SET parado = excluded.parado, apresentado_em = COALESCE(NULLIF(direct_pessoas.apresentado_em, ''), excluded.apresentado_em)"
      ).run(e.conversa, r.pedido === "parar" ? 1 : 0, r.pedido === "parar" ? "" : new Date().toISOString());
    }
    if (r.post_id) contarNoPost(r.post_id, "respostas");
    terminar(e, "respondido", r);
  } catch (erro) {
    const z = erro instanceof ErroZernio ? erro : null;
    if (z?.fatal) gravarZernio({ erro: z.message });
    const resumo = z?.message || "Falha ao montar a resposta.";
    if (!z) console.error("[direct] Falha ao responder:", erro);
    // Problema da conta espera a pessoa resolver; o resto passageiro espera o tempo pedido
    const espera = z?.fatal ? 900 : z?.esperar || 0;
    if (espera && (z?.fatal || e.tentativas + 1 < TENTATIVAS)) {
      d.prepare("UPDATE direct_eventos SET tentativas = tentativas + 1, proxima_em = ?, resumo = ? WHERE id = ?").run(new Date(Date.now() + espera * 1000).toISOString(), resumo, e.id);
    } else terminar(e, "erro", { pedido: e.pedido as Resposta["pedido"], resumo });
  }
}

let rodando = false;
let deNovo = false;

/** Responde tudo que esta esperando: ate 4 pessoas ao mesmo tempo, uma mensagem por pessoa de cada vez. */
export async function rodadaDirect(): Promise<void> {
  if (rodando) {
    deNovo = true;
    return;
  }
  rodando = true;
  try {
    do {
      deNovo = false;
      while (directAtivo()) {
        const lote = dbDirect()
          .prepare(
            `SELECT * FROM direct_eventos e WHERE status = 'pendente' AND proxima_em <= ?
             AND NOT EXISTS (SELECT 1 FROM direct_eventos a WHERE a.conversa = e.conversa AND a.status = 'pendente' AND a.rowid < e.rowid)
             ORDER BY rowid LIMIT 4`
          )
          .all(new Date().toISOString()) as unknown as EventoDirect[];
        if (!lote.length) break;
        await Promise.all(lote.map(atender));
      }
    } while (deNovo);
  } finally {
    rodando = false;
  }
}

let ultimaConferencia = 0;

/** Relogio do servidor: retoma o que ficou para tras, confere a conta de hora em hora e limpa o historico. */
export async function cuidarDoDirect() {
  manterDadosDoWhatsapp();
  const c = lerZernio();
  if (!c.chave || !c.conta_id) return;
  const espera = c.erro ? 10 * 60_000 : 3_600_000;
  if (Date.now() - ultimaConferencia > espera) {
    ultimaConferencia = Date.now();
    await conferirZernio();
    // Conversas ficam 90 dias: o bastante para aprender com elas sem guardar dado pessoal para sempre
    dbDirect().prepare("DELETE FROM direct_eventos WHERE criado_em < ?").run(new Date(Date.now() - 90 * 86_400_000).toISOString());
  }
  await rodadaDirect();
}
