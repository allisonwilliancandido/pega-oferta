import { lerFotoPorNome } from "@/lib/fotos-locais";

/** Foto de oferta guardada pelo pega (publica: Telegram e Evolution baixam por aqui). */
export async function GET(_req: Request, { params }: { params: Promise<{ nome: string }> }) {
  const foto = lerFotoPorNome((await params).nome);
  if (!foto) return new Response("Nao encontrada.", { status: 404 });
  return new Response(new Uint8Array(foto.buf), {
    headers: {
      "Content-Type": foto.tipo,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
