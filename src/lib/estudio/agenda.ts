/**
 * Agenda do Estudio: artes salvas, posts marcados (uma vez ou recorrentes) e o envio deles.
 *
 * Cada vez que um post vence, cada destino vira uma linha em estudio_fila e sai um por um, com
 * as mesmas travas dos outros envios (limite do dia, horario e intervalo). O que a trava segura
 * espera a vez; nada e mandado duas vezes.
 */
import { REDES_BUFFER, PREFIXO_BUFFER, canaisBuffer, contasBuffer, publicarArteNoBuffer } from "../buffer";
import { gerarId, getConfigOperacao, getDb, type Marca, type Oferta } from "../db";
import { MSG_MODO_TESTE, WA_URL, motivoBloqueioLink, motivoTravaSilencioso } from "../disparador";
import { lerFotoPorNome, salvarFotoRecebida, larguraDaImagem } from "../fotos-locais";
import { getDbGrupos, listarGrupos, marcarEnviadaNaEsteira } from "../grupos";
import { linkDoDestino } from "../rastreio";
import { cabecalhosWhatsapp } from "../segredo-interno";
import { semMarcacao } from "../texto-redes";
import { LARGURA, LAYOUTS, type Formato } from "./motor";
import { MAX_REPETIR_HORAS, caberNaRede, proximaOcorrencia, validarProjeto, type ProjetoEstudio } from "./regras";

export interface DestinoAgenda {
  /** JID do grupo do WhatsApp ou "buffer:<canal>". */
  id: string;
  nome: string;
  rede: string;
  instancia: string;
  formato: Formato;
}

interface LinhaAgenda {
  id: string;
  nome: string;
  feed: string;
  story: string;
  destinos: string;
  legenda: string;
  legenda_social: string;
  oferta_id: string;
  repetir_horas: number;
  termina_em: string;
  proximo_em: string;
  status: "ativo" | "pausado" | "concluido";
  criado_em: string;
}

interface LinhaFila {
  id: string;
  agenda_id: string;
  destino: string;
  status: "pendente" | "enviando" | "enviado" | "simulado" | "erro";
  tentativas: number;
  tentar_em: string;
  detalhe: string;
  criado_em: string;
  atualizado_em: string;
}

/** Post que nao conseguiu sair em um dia (limite, servidor desligado) nao sai mais: ja passou da hora. */
const VALIDADE_MS = 24 * 3_600_000;
const MAX_TENTATIVAS = 3;

let pronto = false;
function db() {
  const d = getDb();
  if (pronto) return d;
  getDbGrupos();
  d.exec(`
    CREATE TABLE IF NOT EXISTS estudio_artes (
      id TEXT PRIMARY KEY,
      nome TEXT NOT NULL,
      projeto TEXT NOT NULL,
      oferta_id TEXT NOT NULL DEFAULT '',
      capa TEXT NOT NULL DEFAULT '',
      criado_em TEXT NOT NULL,
      atualizado_em TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS estudio_agenda (
      id TEXT PRIMARY KEY,
      nome TEXT NOT NULL,
      feed TEXT NOT NULL DEFAULT '',
      story TEXT NOT NULL DEFAULT '',
      destinos TEXT NOT NULL,
      legenda TEXT NOT NULL DEFAULT '',
      legenda_social TEXT NOT NULL DEFAULT '',
      oferta_id TEXT NOT NULL DEFAULT '',
      repetir_horas INTEGER NOT NULL DEFAULT 0,
      termina_em TEXT NOT NULL DEFAULT '',
      proximo_em TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'ativo',
      criado_em TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS estudio_fila (
      id TEXT PRIMARY KEY,
      agenda_id TEXT NOT NULL,
      destino TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pendente',
      tentativas INTEGER NOT NULL DEFAULT 0,
      tentar_em TEXT NOT NULL,
      detalhe TEXT NOT NULL DEFAULT '',
      criado_em TEXT NOT NULL,
      atualizado_em TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_estudio_fila_status ON estudio_fila(status, tentar_em);
    CREATE INDEX IF NOT EXISTS idx_estudio_fila_agenda ON estudio_fila(agenda_id, criado_em);
  `);
  pronto = true;
  return d;
}

const iso = (ms = Date.now()) => new Date(ms).toISOString();
const nomeLimpo = (v: unknown, padrao: string) => (typeof v === "string" ? v.trim().slice(0, 80) : "") || padrao;

/** Guarda a imagem em dados/fotos e devolve o nome do arquivo. */
function guardarImagem(base64: unknown): string {
  return typeof base64 === "string" ? salvarFotoRecebida(base64).split("/").pop() || "" : "";
}

/** Erro do pedido (dado que falta ou nao serve): a rota devolve 400 com o texto. */
export class ErroEstudio extends Error {}

// ---------- Artes salvas ----------

export function listarArtes() {
  return db().prepare("SELECT id, nome, capa, atualizado_em FROM estudio_artes ORDER BY atualizado_em DESC LIMIT 200").all();
}

export function lerArte(id: string) {
  const a = db().prepare("SELECT id, nome, projeto, oferta_id FROM estudio_artes WHERE id = ?").get(id) as
    | { id: string; nome: string; projeto: string; oferta_id: string }
    | undefined;
  return a ? { ...a, projeto: JSON.parse(a.projeto) as ProjetoEstudio } : null;
}

export function salvarArte(d: { id?: unknown; nome?: unknown; projeto?: unknown; capa?: unknown; oferta_id?: unknown }): string {
  const projeto = validarProjeto(d.projeto);
  if (!projeto) throw new ErroEstudio("Arte inválida. Recarregue a página e tente de novo.");
  // As fotos viram arquivo: o banco guarda so o link delas
  for (const e of Object.values(projeto.states)) {
    if (!e.img.startsWith("data:")) continue;
    const nome = guardarImagem(e.img);
    if (!nome) throw new ErroEstudio("Foto grande demais ou inválida (máximo 5 MB).");
    e.img = `/api/fotos/${nome}`;
  }
  const texto = JSON.stringify({ version: 4, ...projeto });
  const nome = nomeLimpo(d.nome, LAYOUTS[projeto.layout]);
  const capa = guardarImagem(d.capa);
  const oferta = typeof d.oferta_id === "string" ? d.oferta_id.slice(0, 60) : "";
  const id = typeof d.id === "string" ? d.id : "";
  if (id && db().prepare("SELECT 1 FROM estudio_artes WHERE id = ?").get(id)) {
    db().prepare("UPDATE estudio_artes SET nome = ?, projeto = ?, capa = ?, oferta_id = ?, atualizado_em = ? WHERE id = ?").run(nome, texto, capa, oferta, iso(), id);
    return id;
  }
  const novo = gerarId("art");
  db()
    .prepare("INSERT INTO estudio_artes (id, nome, projeto, oferta_id, capa, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(novo, nome, texto, oferta, capa, iso(), iso());
  return novo;
}

export function apagarArte(id: string) {
  db().prepare("DELETE FROM estudio_artes WHERE id = ?").run(id);
}

// ---------- Destinos ----------

/** Grupos do WhatsApp conectados e canais do Buffer que publicam sozinhos. */
export async function destinosDisponiveis() {
  const grupos = listarGrupos()
    .filter((g) => !g.jid.startsWith(PREFIXO_BUFFER))
    .map((g) => ({ id: g.jid, nome: g.nome || "Grupo sem nome", rede: "whatsapp", instancia: g.instancia, avatar: "" }));
  const canais = contasBuffer().length ? await canaisBuffer().catch(() => []) : [];
  const redes = canais
    .filter((c) => c.suportado && !c.so_lembrete && !c.bloqueado)
    .map((c) => ({ id: `${PREFIXO_BUFFER}${c.id}`, nome: c.nome, rede: c.rede, instancia: "", avatar: c.avatar }));
  return [...grupos, ...redes];
}

// ---------- Agendar ----------

export async function agendar(d: Record<string, unknown>): Promise<string> {
  const pedidos = Array.isArray(d.destinos) ? (d.destinos as Array<{ id?: unknown; formato?: unknown }>).slice(0, 100) : [];
  const disponiveis = new Map((await destinosDisponiveis()).map((x) => [x.id, x]));
  const destinos = new Map<string, DestinoAgenda>();
  for (const p of pedidos) {
    const achado = disponiveis.get(String(p.id));
    if (!achado) throw new ErroEstudio("Um dos destinos não está mais conectado. Atualize a página.");
    const formato: Formato = p.formato === "story" ? "story" : "feed";
    destinos.set(`${achado.id}|${formato}`, { id: achado.id, nome: achado.nome, rede: achado.rede, instancia: achado.instancia, formato });
  }
  if (!destinos.size) throw new ErroEstudio("Escolha pelo menos um lugar para publicar.");

  const artes = (d.artes && typeof d.artes === "object" ? d.artes : {}) as Record<string, unknown>;
  const arquivos = { feed: "", story: "" };
  for (const formato of new Set([...destinos.values()].map((x) => x.formato))) {
    const nome = guardarImagem(artes[formato]);
    const foto = nome.endsWith(".jpg") ? lerFotoPorNome(nome) : null;
    if (!foto || larguraDaImagem(foto.buf) !== LARGURA) throw new ErroEstudio("Não deu para ler a arte. Tente de novo.");
    arquivos[formato] = nome;
  }

  const legenda = typeof d.legenda === "string" ? d.legenda.trim().slice(0, 3000) : "";
  const social = typeof d.legenda_social === "string" ? d.legenda_social.trim().slice(0, 3000) : "";
  const lista = [...destinos.values()];
  if (!legenda && lista.some((x) => x.rede === "whatsapp")) throw new ErroEstudio("Escreva a mensagem que vai junto com a arte nos grupos.");

  const ofertaId = typeof d.oferta_id === "string" ? d.oferta_id : "";
  const bloqueio = ofertaId ? bloqueioDaOferta(ofertaId, `${legenda}\n${social}`) : null;
  if (bloqueio) throw new ErroEstudio(bloqueio);

  const agora = Date.now();
  const quando = d.quando ? Date.parse(String(d.quando)) : agora;
  if (!Number.isFinite(quando)) throw new ErroEstudio("Data inválida.");
  if (quando < agora - 5 * 60_000) throw new ErroEstudio("Esse horário já passou. Escolha outro.");
  const repetir = Math.round(Number(d.repetir_horas) || 0);
  if (repetir < 0 || repetir > MAX_REPETIR_HORAS) throw new ErroEstudio("Repita entre 1 hora e 60 dias.");
  const termina = repetir && d.termina_em ? Date.parse(String(d.termina_em)) : 0;
  if (Number.isNaN(termina) || (termina && termina <= quando)) throw new ErroEstudio("A data de parar precisa ser depois do primeiro post.");

  const id = gerarId("agd");
  db()
    .prepare(
      `INSERT INTO estudio_agenda (id, nome, feed, story, destinos, legenda, legenda_social, oferta_id, repetir_horas, termina_em, proximo_em, status, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ativo', ?)`
    )
    .run(
      id, nomeLimpo(d.nome, "Arte do Estúdio"), arquivos.feed, arquivos.story, JSON.stringify(lista), legenda, social, ofertaId,
      repetir, termina ? iso(termina) : "", iso(quando), iso()
    );
  return id;
}

/** O link da oferta vai no texto? Entao vale a regra dos disparos: loja oficial e com a tag do usuario. */
function bloqueioDaOferta(ofertaId: string, texto: string): string | null {
  const oferta = db().prepare("SELECT * FROM ofertas WHERE id = ?").get(ofertaId) as Oferta | undefined;
  if (!oferta || !texto.includes(oferta.url_afiliado)) return null;
  return motivoBloqueioLink(oferta, db().prepare("SELECT * FROM marcas WHERE id = ?").get(oferta.marca_id) as Marca | undefined);
}

export function listarAgenda() {
  const linhas = db()
    .prepare(
      `SELECT a.* FROM estudio_agenda a
       ORDER BY CASE a.status WHEN 'ativo' THEN 0 WHEN 'pausado' THEN 1 ELSE 2 END,
         CASE WHEN a.status = 'ativo' THEN a.proximo_em END ASC, a.criado_em DESC LIMIT 200`
    )
    .all() as unknown as LinhaAgenda[];
  const envios = db().prepare("SELECT * FROM estudio_fila WHERE agenda_id = ? ORDER BY criado_em DESC, rowid LIMIT 60");
  return linhas.map((a) => ({
    ...a,
    destinos: JSON.parse(a.destinos) as DestinoAgenda[],
    envios: (envios.all(a.id) as unknown as LinhaFila[]).map((f) => {
      const d = JSON.parse(f.destino) as DestinoAgenda;
      return { id: f.id, nome: d.nome, rede: d.rede, formato: d.formato, status: f.status, detalhe: f.detalhe, criado_em: f.criado_em, atualizado_em: f.atualizado_em };
    }),
  }));
}

function enfileirar(a: LinhaAgenda) {
  const ins = db().prepare(
    "INSERT INTO estudio_fila (id, agenda_id, destino, tentar_em, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?)"
  );
  const t = iso();
  for (const d of JSON.parse(a.destinos) as DestinoAgenda[]) ins.run(gerarId("efl"), a.id, JSON.stringify(d), t, t, t);
}

export function mudarAgenda(id: string, acao: string) {
  const a = db().prepare("SELECT * FROM estudio_agenda WHERE id = ?").get(id) as unknown as LinhaAgenda | undefined;
  if (!a) throw new ErroEstudio("Esse agendamento não existe mais.");
  if (acao === "pausar" && a.status === "ativo") {
    db().prepare("UPDATE estudio_agenda SET status = 'pausado' WHERE id = ?").run(id);
  } else if (acao === "retomar" && a.status === "pausado") {
    // Parado, a hora pode ter passado: volta no proximo horario, sem postar na hora do clique
    const atual = Date.parse(a.proximo_em);
    const prox = atual > Date.now() ? atual : proximaOcorrencia(atual, a.repetir_horas, Date.now(), Date.parse(a.termina_em) || 0);
    db().prepare("UPDATE estudio_agenda SET status = ?, proximo_em = ? WHERE id = ?").run(prox ? "ativo" : "concluido", prox ? iso(prox) : "", id);
  } else if (acao === "agora") {
    const esperando = db().prepare("SELECT 1 FROM estudio_fila WHERE agenda_id = ? AND status IN ('pendente', 'enviando')").get(id);
    if (esperando) throw new ErroEstudio("Esse post já está na fila para sair.");
    enfileirar(a);
  } else if (acao === "tentar") {
    db()
      .prepare("UPDATE estudio_fila SET status = 'pendente', tentativas = 0, tentar_em = ?, criado_em = ?, atualizado_em = ? WHERE agenda_id = ? AND status = 'erro'")
      .run(iso(), iso(), iso(), id);
  } else {
    throw new ErroEstudio("Ação inválida.");
  }
}

export function apagarAgenda(id: string) {
  db().prepare("DELETE FROM estudio_fila WHERE agenda_id = ?").run(id);
  db().prepare("DELETE FROM estudio_agenda WHERE id = ?").run(id);
}

// ---------- Envio ----------

type Resultado = { ok: boolean; detalhe: string; tentarDeNovo?: boolean };

async function enviarWhatsapp(d: DestinoAgenda, jpeg: Buffer, texto: string): Promise<Resultado> {
  try {
    const res = await fetch(`${WA_URL}/enviar`, {
      method: "POST",
      signal: AbortSignal.timeout(100_000),
      headers: { "Content-Type": "application/json", ...cabecalhosWhatsapp() },
      body: JSON.stringify({ destino: d.id, texto, imagem_base64: jpeg.toString("base64"), ...(d.instancia ? { instancia: d.instancia } : {}) }),
    });
    const r = (await res.json().catch(() => ({}))) as { ok?: boolean; erro?: string };
    if (res.ok && r.ok) return { ok: true, detalhe: "Enviado no grupo." };
    // 503 = WhatsApp desconectado: com certeza nao saiu, da para tentar de novo
    return { ok: false, detalhe: r.erro || "O WhatsApp não aceitou o envio.", tentarDeNovo: res.status === 503 };
  } catch (e) {
    // Estourou o tempo: pode ter saido. Nao repete sozinho para nao postar duas vezes.
    if (e instanceof Error && e.name === "TimeoutError") return { ok: false, detalhe: "O WhatsApp demorou a responder. Confira no grupo se saiu." };
    return { ok: false, detalhe: "O serviço do WhatsApp está fora do ar.", tentarDeNovo: true };
  }
}

async function enviarUm(a: LinhaAgenda, d: DestinoAgenda): Promise<Resultado & { texto: string; simulado?: boolean }> {
  const base = d.rede === "whatsapp" ? a.legenda : a.legenda_social;
  const bloqueio = a.oferta_id ? bloqueioDaOferta(a.oferta_id, base) : null;
  if (bloqueio) return { ok: false, detalhe: bloqueio, texto: base };

  // Mesmo rastreamento dos disparos: o link sai com a identificacao deste grupo ou canal
  let texto = base;
  const oferta = a.oferta_id ? (db().prepare("SELECT * FROM ofertas WHERE id = ?").get(a.oferta_id) as Oferta | undefined) : undefined;
  const temLink = Boolean(oferta?.url_afiliado && base.includes(oferta.url_afiliado));
  if (oferta && temLink) {
    const nome = d.rede === "whatsapp" ? d.nome : `${REDES_BUFFER[d.rede] || d.rede} · ${d.nome}`;
    const url = await linkDoDestino(oferta, d.id, nome, d.rede);
    // Link na legenda do Instagram nao e clicavel: quem quer comprar vai pelo link na bio
    texto = base.split(oferta.url_afiliado).join(d.rede === "instagram" ? "link na bio" : url);
  }
  if (d.rede !== "whatsapp") texto = caberNaRede(d.rede, semMarcacao(texto));

  if (getConfigOperacao().modo_teste) return { ok: true, simulado: true, detalhe: MSG_MODO_TESTE, texto };
  const foto = lerFotoPorNome(d.formato === "story" ? a.story : a.feed);
  if (!foto) return { ok: false, detalhe: "O arquivo da arte não existe mais. Agende de novo.", texto };
  const r =
    d.rede === "whatsapp"
      ? await enviarWhatsapp(d, foto.buf, texto)
      : await publicarArteNoBuffer(d.id.slice(PREFIXO_BUFFER.length), d.rede, d.formato, foto.buf, texto || a.nome, a.oferta_id);
  return { ...r, texto };
}

/** Posts que venceram entram na fila; o recorrente ja fica com a proxima data. */
function abrirVencidos() {
  const agora = Date.now();
  const vencidos = db()
    .prepare("SELECT * FROM estudio_agenda WHERE status = 'ativo' AND proximo_em != '' AND proximo_em <= ?")
    .all(iso(agora)) as unknown as LinhaAgenda[];
  for (const a of vencidos) {
    const prox = proximaOcorrencia(Date.parse(a.proximo_em), a.repetir_horas, agora, Date.parse(a.termina_em) || 0);
    // A vez anterior ainda esta esperando (trava ou limite): nao empilha outra igual
    const esperando = db().prepare("SELECT 1 FROM estudio_fila WHERE agenda_id = ? AND status IN ('pendente', 'enviando')").get(a.id);
    db().exec("BEGIN");
    try {
      db().prepare("UPDATE estudio_agenda SET proximo_em = ?, status = ? WHERE id = ?").run(prox ? iso(prox) : "", prox ? "ativo" : "concluido", a.id);
      if (!esperando) enfileirar(a);
      db().exec("COMMIT");
    } catch (e) {
      db().exec("ROLLBACK");
      throw e;
    }
  }
}

let emAndamento = false;

/** Chamado a cada 20s pelo relogio de envios (src/instrumentation-node.ts). */
export async function rodadaEstudio(): Promise<{ enviados: number }> {
  if (emAndamento) return { enviados: 0 };
  emAndamento = true;
  let enviados = 0;
  try {
    const marcar = db().prepare("UPDATE estudio_fila SET status = ?, detalhe = ?, tentar_em = ?, atualizado_em = ? WHERE id = ?");
    // O servidor caiu no meio de um envio: pode ter saido, entao nao repete sozinho
    db()
      .prepare("UPDATE estudio_fila SET status = 'erro', detalhe = 'O sistema reiniciou no meio do envio. Confira se saiu.', atualizado_em = ? WHERE status = 'enviando'")
      .run(iso());
    db()
      .prepare(
        `UPDATE estudio_fila SET status = 'erro', detalhe = 'Passou de 24 horas esperando e não saiu.' || CASE WHEN detalhe != '' THEN ' ' || detalhe ELSE '' END, atualizado_em = ?
         WHERE status = 'pendente' AND criado_em < ? AND agenda_id NOT IN (SELECT id FROM estudio_agenda WHERE status = 'pausado')`
      )
      .run(iso(), iso(Date.now() - VALIDADE_MS));
    abrirVencidos();

    for (let i = 0; i < 10; i++) {
      const f = db()
        .prepare(
          `SELECT f.* FROM estudio_fila f JOIN estudio_agenda a ON a.id = f.agenda_id
           WHERE f.status = 'pendente' AND f.tentar_em <= ? AND a.status != 'pausado' ORDER BY f.criado_em, f.rowid LIMIT 1`
        )
        .get(iso()) as unknown as LinhaFila | undefined;
      if (!f) break;
      const trava = motivoTravaSilencioso();
      if (trava) {
        marcar.run("pendente", trava, f.tentar_em, iso(), f.id);
        break;
      }
      const a = db().prepare("SELECT * FROM estudio_agenda WHERE id = ?").get(f.agenda_id) as unknown as LinhaAgenda;
      const d = JSON.parse(f.destino) as DestinoAgenda;
      marcar.run("enviando", "", f.tentar_em, iso(), f.id);
      let r: Awaited<ReturnType<typeof enviarUm>>;
      try {
        r = await enviarUm(a, d);
      } catch (e) {
        r = { ok: false, detalhe: e instanceof Error ? e.message : "Falha no envio.", texto: "" };
      }
      const tentativas = f.tentativas + 1;
      const status = r.ok ? (r.simulado ? "simulado" : "enviado") : "erro";
      const deNovo = !r.ok && Boolean(r.tentarDeNovo) && tentativas < MAX_TENTATIVAS;
      marcar.run(deNovo ? "pendente" : status, r.detalhe, iso(Date.now() + (deNovo ? 2 * 60_000 : 0)), iso(), f.id);
      db().prepare("UPDATE estudio_fila SET tentativas = ? WHERE id = ?").run(tentativas, f.id);
      if (deNovo) continue;
      // No historico geral: conta no limite do dia, no intervalo e no rastreamento
      db()
        .prepare("INSERT INTO envios (id, oferta_id, conexao_id, canal, destino, status, detalhe, mensagem, criado_em) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?)")
        .run(gerarId("env"), a.oferta_id, d.rede === "whatsapp" ? "whatsapp_baileys" : "buffer", d.id, status, `Estúdio · ${a.nome}: ${r.detalhe}`, r.texto, iso());
      if (r.ok) {
        marcarEnviadaNaEsteira(d.id, a.oferta_id);
        enviados++;
      }
    }
  } finally {
    emAndamento = false;
  }
  return { enviados };
}
