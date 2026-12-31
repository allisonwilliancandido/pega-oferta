import { postDoCodigo, contarNoPost } from "@/lib/direct/codigos";
import { normalizarCodigo } from "@/lib/direct/regras";
import { ehRobo } from "@/lib/rastreio-link";

export const dynamic = "force-dynamic";

/** seudominio.com/K47: abre a bio com a oferta daquele story em destaque. */
export async function GET(req: Request, context: { params: Promise<{ codigo: string }> }) {
  const codigo = normalizarCodigo((await context.params).codigo);
  if (!codigo) return new Response("Página não encontrada.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const post = postDoCodigo(codigo);
  if (post && !ehRobo(req.headers.get("user-agent") || "")) contarNoPost(post.id, "visitas");
  const doDirect = new URL(req.url).searchParams.has("d") ? "&d=1" : "";
  return new Response(null, { status: 302, headers: { Location: `/bio?c=${codigo}${doDirect}`, "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
