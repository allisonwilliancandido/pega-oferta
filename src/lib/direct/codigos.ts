/**
 * Codigo curto de cada post do Instagram (K47). Vai escrito na arte e funciona no direct, na busca
 * da bio e em seudominio.com/K47. A mesma linha diz de qual oferta e cada story.
 */
import { getDb, type Oferta } from "../db";
import { TOTAL_CODIGOS, codigoLivre, maisPertoNaHora, normalizarCodigo } from "./regras";

/** A coluna nichos entra na tabela pela Esteira (lib/grupos), fora do tipo Oferta. */
export type OfertaComNichos = Oferta & { nichos?: string | null };

export interface PostComCodigo {
  id: number;
  codigo: string;
  oferta_id: string;
  canal: string;
  tipo: "story" | "feed";
  /** Id do story ou post no Instagram, descoberto na primeira resposta. */
  midia_id: string;
  criado_em: string;
  publicado_em: string;
  /** Modelo da arte (impacto, ficha, cartao...), para saber qual traz mais resposta. */
  modelo: string;
  respostas: number;
  visitas: number;
}

let pronto = false;
export function dbCodigos() {
  const d = getDb();
  if (!pronto) {
    d.exec(`
      CREATE TABLE IF NOT EXISTS story_codigos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        codigo TEXT NOT NULL,
        oferta_id TEXT NOT NULL,
        canal TEXT NOT NULL,
        tipo TEXT NOT NULL DEFAULT 'story',
        midia_id TEXT NOT NULL DEFAULT '',
        criado_em TEXT NOT NULL,
        publicado_em TEXT NOT NULL DEFAULT '',
        respostas INTEGER NOT NULL DEFAULT 0,
        visitas INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_story_codigo ON story_codigos(codigo, id);
      CREATE INDEX IF NOT EXISTS idx_story_midia ON story_codigos(midia_id);
      CREATE INDEX IF NOT EXISTS idx_story_publicado ON story_codigos(publicado_em);
    `);
    try {
      d.exec("ALTER TABLE story_codigos ADD COLUMN modelo TEXT NOT NULL DEFAULT ''");
    } catch {
      /* coluna ja existe */
    }
    pronto = true;
  }
  return d;
}

/** Separa um codigo para a arte. `publicado` marca que o post saiu mesmo. */
export function reservarCodigo(ofertaId: string, canal: string, tipo: "story" | "feed" = "story"): { codigo: string; publicado: (modelo: string) => void } {
  const d = dbCodigos();
  const publicar = (id: number) => (modelo: string) => {
    d.prepare("UPDATE story_codigos SET publicado_em = ?, modelo = ? WHERE id = ?").run(new Date().toISOString(), modelo, id);
  };
  const ontem = new Date(Date.now() - 86_400_000).toISOString();
  // Tentativa que falhou: usa o mesmo codigo, sem gastar outro
  const parado = d
    .prepare("SELECT id, codigo FROM story_codigos WHERE oferta_id = ? AND canal = ? AND tipo = ? AND publicado_em = '' AND criado_em >= ? ORDER BY id DESC LIMIT 1")
    .get(ofertaId, canal, tipo, ontem) as { id: number; codigo: string } | undefined;
  if (parado) return { codigo: parado.codigo, publicado: publicar(parado.id) };

  // Os mais recentes ficam presos; quando a lista enche, o mais antigo volta a valer
  const recentes = d
    .prepare("SELECT codigo FROM story_codigos GROUP BY codigo ORDER BY MAX(id) DESC LIMIT ?")
    .all(TOTAL_CODIGOS - 50) as Array<{ codigo: string }>;
  const codigo = codigoLivre(new Set(recentes.map((r) => r.codigo))) as string;
  const r = d
    .prepare("INSERT INTO story_codigos (codigo, oferta_id, canal, tipo, criado_em) VALUES (?, ?, ?, ?, ?)")
    .run(codigo, ofertaId, canal, tipo, new Date().toISOString());
  return { codigo, publicado: publicar(Number(r.lastInsertRowid)) };
}

export function postDoCodigo(bruto: unknown): PostComCodigo | null {
  const codigo = normalizarCodigo(bruto);
  if (!codigo) return null;
  return (dbCodigos().prepare("SELECT * FROM story_codigos WHERE codigo = ? ORDER BY id DESC LIMIT 1").get(codigo) as unknown as PostComCodigo) || null;
}

export function postDaMidia(midiaId: string): PostComCodigo | null {
  if (!midiaId) return null;
  return (dbCodigos().prepare("SELECT * FROM story_codigos WHERE midia_id = ? ORDER BY id DESC LIMIT 1").get(midiaId) as unknown as PostComCodigo) || null;
}

/** Liga ids do Instagram aos nossos posts pelo horario em que sairam. */
export function ligarMidias(tipo: "story" | "feed", midias: Array<{ id: string; quando: string }>) {
  const d = dbCodigos();
  for (const m of midias) {
    if (!m.id || postDaMidia(m.id)) continue;
    const t = Date.parse(m.quando);
    if (!Number.isFinite(t)) continue;
    const perto = d
      .prepare("SELECT * FROM story_codigos WHERE tipo = ? AND midia_id = '' AND publicado_em >= ? AND publicado_em <= ?")
      .all(tipo, new Date(t - 900_000).toISOString(), new Date(t + 900_000).toISOString()) as unknown as PostComCodigo[];
    const post = maisPertoNaHora(m.quando, perto);
    if (post) d.prepare("UPDATE story_codigos SET midia_id = ? WHERE id = ?").run(m.id, post.id);
  }
}

export function contarNoPost(id: number, coluna: "respostas" | "visitas") {
  dbCodigos().prepare(`UPDATE story_codigos SET ${coluna} = ${coluna} + 1 WHERE id = ?`).run(id);
}

/** Codigo mais novo de cada oferta, para mostrar nos cards da bio. */
export function codigosDasOfertas(ids: string[]): Map<string, string> {
  if (!ids.length) return new Map();
  const linhas = dbCodigos()
    .prepare(`SELECT oferta_id, codigo FROM story_codigos WHERE publicado_em != '' AND oferta_id IN (${ids.map(() => "?").join(",")}) ORDER BY id`)
    .all(...ids) as Array<{ oferta_id: string; codigo: string }>;
  return new Map(linhas.map((l) => [l.oferta_id, l.codigo]));
}

export function ofertaPublica(id: string): OfertaComNichos | null {
  return (getDb().prepare("SELECT * FROM ofertas WHERE id = ? AND exemplo = 0 AND url_afiliado != ''").get(id) as unknown as OfertaComNichos) || null;
}
