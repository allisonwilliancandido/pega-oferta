import { NextResponse } from "next/server";
import { setTimeout as aguardar } from "node:timers/promises";
import { getDb, type Marca } from "@/lib/db";
import { ehLojaOficial, NOMES_LOJAS } from "@/lib/afiliado";
import { parsearTextoOferta } from "@/lib/parser";
import { jaExisteRecente } from "@/lib/coletor";
import { gravarOfertaManual } from "@/lib/oferta-manual";

export const dynamic = "force-dynamic";

const MAX_LINKS = 30;
/** Pausa entre um link e outro: cada link abre a pagina do produto, e nao queremos martelar a loja. */
const PAUSA_MS = 1500;

type Status = "ok" | "repetida" | "sem_tag" | "nao_loja" | "erro";
interface ResultadoLink {
  link: string;
  status: Status;
  titulo?: string;
  loja?: string;
  preco?: number;
  detalhe?: string;
}

/** Aceita um link por linha (ou texto solto com varios links). Tira repetidos e limita a quantidade. */
function extrairLinks(texto: string): string[] {
  const achados = texto.match(/https?:\/\/[^\s<>"'\])]+/gi) || [];
  return Array.from(new Set(achados.map((l) => l.replace(/[.,;]+$/, ""))));
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { texto?: string; aprovar?: boolean; marca_id?: string };
  const links = extrairLinks(body.texto || "");
  if (links.length === 0) {
    return NextResponse.json({ erro: "Cole pelo menos um link (um por linha)." }, { status: 400 });
  }
  if (links.length > MAX_LINKS) {
    return NextResponse.json(
      { erro: `Muitos links de uma vez (${links.length}). Cole até ${MAX_LINKS} por vez.` },
      { status: 400 }
    );
  }

  const db = getDb();
  const marca = (
    body.marca_id
      ? db.prepare("SELECT * FROM marcas WHERE id = ?").get(body.marca_id)
      : db.prepare("SELECT * FROM marcas ORDER BY criado_em ASC LIMIT 1").get()
  ) as Marca | undefined;
  if (!marca) return NextResponse.json({ erro: "Nenhuma marca encontrada." }, { status: 400 });

  const aprovar = body.aprovar !== false;
  const resultados: ResultadoLink[] = [];

  for (let i = 0; i < links.length; i++) {
    const link = links[i];
    if (i > 0) await aguardar(PAUSA_MS);
    try {
      const p = await parsearTextoOferta(link, marca);
      const base = { link, titulo: p.titulo, loja: p.loja, preco: p.preco };
      if (!ehLojaOficial(p.loja)) {
        resultados.push({ ...base, status: "nao_loja", detalhe: "Não é link de loja oficial (Amazon, Mercado Livre, Shopee, AliExpress, Natura ou Avon)." });
      } else if (!p.convertido) {
        resultados.push({
          ...base,
          status: "sem_tag",
          detalhe: `Falta a sua tag da ${NOMES_LOJAS[p.loja] || p.loja} em Contas de Afiliado. Não foi salva.`,
        });
      } else if (jaExisteRecente(p.hash_dedup)) {
        resultados.push({ ...base, status: "repetida", detalhe: "Já existe uma oferta igual recente." });
      } else {
        gravarOfertaManual(p, link, marca, aprovar);
        resultados.push({ ...base, status: "ok" });
      }
    } catch (e) {
      resultados.push({ link, status: "erro", detalhe: e instanceof Error ? e.message : "Erro ao ler o link." });
    }
  }

  const salvas = resultados.filter((r) => r.status === "ok").length;
  return NextResponse.json({ salvas, total: links.length, resultados });
}
