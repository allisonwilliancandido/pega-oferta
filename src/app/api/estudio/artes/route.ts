import { NextResponse } from "next/server";
import { ErroEstudio, apagarArte, lerArte, listarArtes, salvarArte } from "@/lib/estudio/agenda";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ artes: listarArtes() });
  const arte = lerArte(id);
  return arte ? NextResponse.json({ arte }) : NextResponse.json({ erro: "Essa arte não existe mais." }, { status: 404 });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    return NextResponse.json({ id: salvarArte(body), artes: listarArtes() });
  } catch (e) {
    if (e instanceof ErroEstudio) return NextResponse.json({ erro: e.message }, { status: 400 });
    throw e;
  }
}

export async function DELETE(req: Request) {
  apagarArte(new URL(req.url).searchParams.get("id") || "");
  return NextResponse.json({ artes: listarArtes() });
}
