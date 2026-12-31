import { assinaturaConfere } from "@/lib/direct/regras";
import { rodadaDirect, receberEvento } from "@/lib/direct/fila";
import { lerZernio } from "@/lib/direct/zernio";

export const dynamic = "force-dynamic";

const MAX = 512 * 1024;
const responder = (status: number, ok: boolean) => Response.json({ ok }, { status });

/** Avisos do Zernio. Rota publica: so vale com a assinatura certa. Responde na hora e atende depois. */
export async function POST(req: Request) {
  if (Number(req.headers.get("content-length")) > MAX) return responder(413, false);
  const corpo = await req.text();
  if (corpo.length > MAX) return responder(413, false);
  const { segredo } = lerZernio();
  const assinado = assinaturaConfere(
    { id: req.headers.get("webhook-id"), quando: req.headers.get("webhook-timestamp"), assinatura: req.headers.get("webhook-signature") },
    corpo,
    segredo
  );
  if (!assinado) return responder(401, false);
  let evento: unknown;
  try {
    evento = JSON.parse(corpo);
  } catch {
    return responder(400, false);
  }
  if (receberEvento(evento)) rodadaDirect().catch((e) => console.error("[direct] Falha na rodada:", e));
  return responder(200, true);
}
