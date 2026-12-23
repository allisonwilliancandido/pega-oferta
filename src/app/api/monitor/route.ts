import { NextResponse } from "next/server";
import { z } from "zod";
import { gerarId } from "@/lib/db";
import { getDbV4, type MonitorPreco } from "@/lib/db-v4";
import { detectarLoja } from "@/lib/afiliado";
import { extrairMetadadosUrl } from "@/lib/scraper-og";

export const dynamic = "force-dynamic";

const criarSchema = z.object({
  url: z.string().url(),
  titulo: z.string().optional().default(""),
  preco_alvo: z.coerce.number().min(1),
  preco_atual: z.coerce.number().optional().default(0),
  /** Pedido VIP que recebe o aviso no WhatsApp quando o preco chegar no alvo. */
  contato_id: z.string().optional().default(""),
});

export async function GET() {
  const db = getDbV4();
  const rows = db
    .prepare("SELECT * FROM monitores_preco ORDER BY CASE status WHEN 'alvo_atingido' THEN 0 ELSE 1 END, criado_em DESC")
    .all() as unknown as MonitorPreco[];
  const contatos = db.prepare("SELECT id, nome FROM crm_contatos").all() as unknown as Array<{ id: string; nome: string }>;
  const nomes = new Map(contatos.map((c) => [c.id, c.nome]));
  return NextResponse.json({
    monitores: rows.map((r) => ({ ...r, contato_nome: r.contato_id ? nomes.get(r.contato_id) || "" : "" })),
  });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = criarSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ erro: "Informe uma URL valida e um preco-alvo." }, { status: 400 });
  }

  const db = getDbV4();
  const { url, preco_alvo } = parsed.data;
  const contatoId = parsed.data.contato_id.trim();
  if (contatoId && !db.prepare("SELECT 1 FROM crm_contatos WHERE id = ?").get(contatoId)) {
    return NextResponse.json({ erro: "Contato do Pedido VIP nao encontrado." }, { status: 400 });
  }
  const loja = detectarLoja(url);
  const meta = await extrairMetadadosUrl(url);

  const titulo = parsed.data.titulo.trim() || meta.tituloPagina || "Produto monitorado";
  const precoAtual = meta.precoAtual > 0 ? meta.precoAtual : parsed.data.preco_atual || 0;
  const menorPreco = precoAtual > 0 ? precoAtual : 0;
  const status = precoAtual > 0 && precoAtual <= preco_alvo ? "alvo_atingido" : "monitorando";
  const agora = new Date().toISOString();
  const id = gerarId("mon");

  db.prepare(`
    INSERT INTO monitores_preco
      (id, titulo, url, loja, imagem_url, preco_atual, preco_alvo, menor_preco, ativo, status, ultimo_check, criado_em, contato_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
  `).run(id, titulo, url, loja, meta.imagemUrl, precoAtual, preco_alvo, menorPreco, status, agora, agora, contatoId);

  const criado = db.prepare("SELECT * FROM monitores_preco WHERE id = ?").get(id) as unknown as MonitorPreco;
  return NextResponse.json({ monitor: { ...criado } }, { status: 201 });
}

/** Liga (ou desliga, com contato_id vazio) o monitor a um Pedido VIP. Ligar de novo libera um novo aviso. */
export async function PATCH(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { id?: string; contato_id?: string };
  if (!body.id) return NextResponse.json({ erro: "ID obrigatorio" }, { status: 400 });
  const db = getDbV4();
  const contatoId = (body.contato_id || "").trim();
  if (contatoId && !db.prepare("SELECT 1 FROM crm_contatos WHERE id = ?").get(contatoId)) {
    return NextResponse.json({ erro: "Contato do Pedido VIP nao encontrado." }, { status: 400 });
  }
  db.prepare("UPDATE monitores_preco SET contato_id = ?, avisado_em = '' WHERE id = ?").run(contatoId, body.id);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ erro: "ID obrigatorio" }, { status: 400 });
  const db = getDbV4();
  db.prepare("DELETE FROM monitores_preco WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}