import type { DatabaseSync } from "node:sqlite";
import type { Oferta } from "./db";

/** As mais novas, de qualquer loja. */
const RECENTES = 60;
/** Lugar garantido de cada loja: sem isso, as que publicam muito tiravam as outras da pagina (e do filtro). */
const POR_LOJA = 12;
/** Mais velha que isso nao entra pelo lugar garantido: o preco provavelmente ja mudou. */
const DIAS_POR_LOJA = 7;

/** `recente`: esta entre as mais novas de todas, e nao so pelo lugar garantido da loja. */
export function ofertasDaVitrine(db: DatabaseSync, agora: number): Array<Oferta & { recente: boolean }> {
  const desde = new Date(agora - DIAS_POR_LOJA * 86_400_000).toISOString();
  const linhas = db
    .prepare(
      `SELECT * FROM (
         SELECT *, COALESCE(NULLIF(enviada_em, ''), criado_em) AS quando,
           ROW_NUMBER() OVER (ORDER BY COALESCE(NULLIF(enviada_em, ''), criado_em) DESC) AS posicao,
           ROW_NUMBER() OVER (PARTITION BY loja ORDER BY COALESCE(NULLIF(enviada_em, ''), criado_em) DESC) AS posicao_loja
         FROM ofertas WHERE status = 'enviada' AND exemplo = 0
       )
       WHERE posicao <= ? OR (posicao_loja <= ? AND quando >= ?)
       ORDER BY posicao`
    )
    .all(RECENTES, POR_LOJA, desde) as unknown as Array<Oferta & { posicao: number }>;
  return linhas.map((o) => ({ ...o, recente: o.posicao <= RECENTES }));
}
