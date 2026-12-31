import { NextResponse } from "next/server";
import { getConfigOperacao } from "@/lib/db";
import { getDbV3 } from "@/lib/db-v3";
import { ErroEstudio, agendar, apagarAgenda, destinosDisponiveis, listarAgenda, mudarAgenda } from "@/lib/estudio/agenda";

export const dynamic = "force-dynamic";

/** Links /entrar/<campanha> de Meus Grupos, para a mensagem dos convites. */
function convites() {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");
  const linhas = getDbV3()
    .prepare("SELECT campanha_slug AS slug, MAX(campanha_nome) AS nome FROM grupos_cascata WHERE ativo = 1 GROUP BY campanha_slug ORDER BY nome")
    .all() as Array<{ slug: string; nome: string }>;
  return linhas.map((l) => ({ nome: l.nome, url: `${base}/entrar/${l.slug}` }));
}

export async function GET(req: Request) {
  if (new URL(req.url).searchParams.has("destinos")) {
    const cfg = getConfigOperacao();
    return NextResponse.json({
      destinos: await destinosDisponiveis(),
      convites: convites(),
      modo_teste: cfg.modo_teste,
      horario_inicio: cfg.horario_inicio,
      horario_fim: cfg.horario_fim,
    });
  }
  return NextResponse.json({ agenda: listarAgenda() });
}

async function responder(fn: () => unknown) {
  try {
    await fn();
    return NextResponse.json({ ok: true, agenda: listarAgenda() });
  } catch (e) {
    if (e instanceof ErroEstudio) return NextResponse.json({ erro: e.message }, { status: 400 });
    throw e;
  }
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  return responder(() => agendar(body));
}

export async function PATCH(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { id?: string; acao?: string };
  return responder(() => mudarAgenda(String(body.id || ""), String(body.acao || "")));
}

export async function DELETE(req: Request) {
  const id = new URL(req.url).searchParams.get("id") || "";
  return responder(() => apagarAgenda(id));
}
