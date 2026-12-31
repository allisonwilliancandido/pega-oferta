import sharp from "sharp";
import { fotoDoProduto } from "@/lib/arte-story";
import { ofertaPublica } from "@/lib/direct/codigos";

export const dynamic = "force-dynamic";

const guardadas = new Map<string, Buffer>();

/** Foto da oferta em JPEG quadrado, para o cartao do direct (o Instagram nao aceita WebP). */
export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const oferta = ofertaPublica((await context.params).id);
  if (!oferta) return new Response(null, { status: 404 });
  let jpeg = guardadas.get(oferta.id);
  if (!jpeg) {
    const png = await fotoDoProduto(oferta.imagem_url);
    if (!png) return new Response(null, { status: 404 });
    jpeg = await sharp(png).resize(800, 800, { fit: "contain", background: "#ffffff" }).flatten({ background: "#ffffff" }).jpeg({ quality: 85 }).toBuffer();
    if (guardadas.size >= 60) guardadas.delete(guardadas.keys().next().value as string);
    guardadas.set(oferta.id, jpeg);
  }
  return new Response(new Uint8Array(jpeg), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400" } });
}
