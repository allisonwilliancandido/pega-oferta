import { NextResponse } from "next/server";
import type { Marca, Oferta } from "@/lib/db";
import { getDbGrupos } from "@/lib/grupos";
import { formatarMensagemOferta, limparTituloOferta } from "@/lib/parser";
import { NICHOS_DA_CATEGORIA, categoriaDosNichos } from "@/lib/estudio/regras";

export const dynamic = "force-dynamic";

const POR_PAGINA = 24;
const TEMPLATE_PADRAO = "🔥 *{{titulo}}*\n\n💰 {{bloco_preco}}\n{{bloco_cupom}}\n\n🛒 {{link}}";

/** Ofertas com foto que as fontes trouxeram, para usar na arte. `id` devolve so uma. */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const db = getDbGrupos();
  const filtros = ["exemplo = 0", "imagem_url != ''"];
  const args: string[] = [];
  const id = p.get("id");
  if (id) {
    filtros.push("id = ?");
    args.push(id);
  }
  const busca = (p.get("q") || "").trim().slice(0, 80);
  if (busca) {
    filtros.push("titulo LIKE ? ESCAPE '\\'");
    args.push(`%${busca.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
  }
  const loja = p.get("loja");
  if (loja) {
    filtros.push("loja = ?");
    args.push(loja);
  }
  const nichos = NICHOS_DA_CATEGORIA[Number(p.get("categoria"))] || [];
  if (nichos.length) {
    filtros.push(`(${nichos.map(() => "(',' || COALESCE(nichos, '') || ',') LIKE ?").join(" OR ")})`);
    args.push(...nichos.map((n) => `%,${n},%`));
  }
  const pagina = Math.max(0, Math.floor(Number(p.get("pagina")) || 0));
  const linhas = db
    .prepare(`SELECT * FROM ofertas WHERE ${filtros.join(" AND ")} ORDER BY criado_em DESC LIMIT ? OFFSET ?`)
    .all(...args, POR_PAGINA + 1, pagina * POR_PAGINA) as unknown as Array<Oferta & { nichos: string | null }>;
  const marcas = new Map((db.prepare("SELECT * FROM marcas").all() as unknown as Marca[]).map((m) => [m.id, m]));
  return NextResponse.json({
    ofertas: linhas.slice(0, POR_PAGINA).map((o) => ({
      id: o.id,
      titulo: limparTituloOferta(o.titulo) || o.titulo,
      loja: o.loja,
      preco: o.preco,
      preco_antigo: o.preco_antigo,
      cupom: o.cupom,
      imagem_url: o.imagem_url,
      criado_em: o.criado_em,
      expirada: o.status === "descartada",
      categoria: categoriaDosNichos(o.nichos),
      mensagem: formatarMensagemOferta(o, marcas.get(o.marca_id)?.template_mensagem || TEMPLATE_PADRAO),
    })),
    tem_mais: linhas.length > POR_PAGINA,
  });
}
