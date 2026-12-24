import { getConfigOperacao } from "@/lib/db";
import { iconeEmPng } from "@/lib/icone-vitrine";

export const dynamic = "force-dynamic";

/** Icone da aba escolhido no painel. */
export async function GET() {
  const png = await iconeEmPng(getConfigOperacao().icone_vitrine_data_url);
  if (!png) return new Response("Nao encontrado.", { status: 404 });
  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
