import { NextResponse } from "next/server";
import { gerarId, type Oferta } from "@/lib/db";
import { getDbV3, type CrmContato } from "@/lib/db-v3";
import { extrairDesejo, ofertaServeAoPedido } from "@/lib/casamento";
import { confirmarPedido } from "@/lib/vip";
import { telefoneDoContato } from "@/lib/telefone-contato";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    telefone?: string;
    nome?: string;
    texto?: string;
  };

  const telefone = telefoneDoContato(body.telefone || "");
  const texto = (body.texto || "").trim();
  if (!telefone || !texto) {
    return NextResponse.json({ ignorado: true, motivo: "Sem telefone ou texto" }, { status: 400 });
  }

  const desejo = extrairDesejo(texto);
  if (!desejo) {
    return NextResponse.json({ ignorado: true, motivo: "Mensagem nao e pedido de alerta" });
  }

  const db = getDbV3();
  const agora = new Date().toISOString();
  const nome = (body.nome || "").trim() || `Lead ${telefone.slice(-4)}`;

  const existente = db
    .prepare("SELECT * FROM crm_contatos WHERE telefone = ? LIMIT 1")
    .get(telefone) as unknown as CrmContato | undefined;

  const notas = `Capturado via WhatsApp: "${texto.slice(0, 120)}"`;
  let contatoId: string;
  // Mesmo pedido de novo (a pessoa repetindo a mensagem) nao zera nada: sem outra confirmacao nem outro aviso
  const mesmoPedido =
    existente &&
    existente.status === "ativo" &&
    existente.desejo_produto.trim().toLowerCase() === desejo.produto.toLowerCase() &&
    Number(existente.desejo_preco_max) === desejo.precoMax;

  if (existente) {
    contatoId = existente.id;
    if (!mesmoPedido) {
      // Pedido novo: volta a valer 1 confirmacao e 1 aviso
      db.prepare(`
        UPDATE crm_contatos
        SET desejo_produto = ?, desejo_preco_max = ?, status = 'ativo', notas = ?,
            confirmado_em = '', avisado_em = '', avisado_oferta_id = ''
        WHERE id = ?
      `).run(desejo.produto, desejo.precoMax, notas, contatoId);
    }
  } else {
    contatoId = gerarId("crm");
    db.prepare(`
      INSERT INTO crm_contatos (id, nome, telefone, tags, desejo_produto, desejo_preco_max, status, notas, criado_em)
      VALUES (?, ?, ?, 'whatsapp, auto', ?, ?, 'ativo', ?, ?)
    `).run(contatoId, nome, telefone, desejo.produto, desejo.precoMax, notas, agora);
  }

  // "Anotado": tenta na hora. Se as travas anti-ban segurarem, a rodada VIP manda logo depois.
  let confirmacao: "enviada" | "pendente" | "ja_enviada" = "pendente";
  if (mesmoPedido && existente?.confirmado_em) {
    confirmacao = "ja_enviada";
  } else {
    const r = await confirmarPedido(contatoId);
    confirmacao = r.ok ? "enviada" : "pendente";
  }

  // Checa se ja existe oferta no catalogo que bate com esse desejo
  const ofertas = db
    .prepare("SELECT * FROM ofertas WHERE status != 'descartada' ORDER BY criado_em DESC LIMIT 50")
    .all() as unknown as Oferta[];
  const match = ofertas.find((o) => ofertaServeAoPedido(o, desejo));

  return NextResponse.json({
    ok: true,
    contato_id: contatoId,
    desejo,
    confirmacao,
    match_imediato: match
      ? { id: match.id, titulo: match.titulo, preco_atual: match.preco, url_afiliado: match.url_afiliado }
      : null,
  }, { status: 201 });
}