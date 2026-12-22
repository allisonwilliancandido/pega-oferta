import { gerarId, getDb, type Marca } from "./db";
import { registrarPrecoHistorico } from "./db-v3";
import type { OfertaParseada } from "./parser";
import { registrarCupomAutomatico } from "./scraper-og";

/** Grava uma oferta colada a mao (um link ou uma mensagem) ja lida pelo parser. Devolve o id. */
export function gravarOfertaManual(
  parseada: OfertaParseada,
  textoOriginal: string,
  marca: Pick<Marca, "id">,
  aprovar: boolean
): string {
  const db = getDb();
  const id = gerarId("ofr");
  db.prepare(`
    INSERT INTO ofertas (
      id, marca_id, fonte_id, titulo, loja, preco, preco_antigo, desconto_pct,
      cupom, url_original, url_afiliado, imagem_url, hash_dedup, status,
      cliques, exemplo, texto_original, criado_em, enviada_em
    ) VALUES (?, ?, 'fnt_manual', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, NULL)
  `).run(
    id,
    marca.id,
    parseada.titulo,
    parseada.loja,
    parseada.preco,
    parseada.preco_antigo,
    parseada.desconto_pct,
    parseada.cupom,
    parseada.url_original,
    parseada.url_afiliado,
    parseada.imagem_url,
    parseada.hash_dedup,
    aprovar ? "aprovada" : "nova",
    textoOriginal.trim(),
    new Date().toISOString()
  );
  if (parseada.cupom) registrarCupomAutomatico(parseada.cupom, parseada.loja, parseada.titulo);
  registrarPrecoHistorico(parseada.hash_dedup, parseada.preco);
  return id;
}
