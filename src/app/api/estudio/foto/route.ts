import { NextResponse } from "next/server";
import sharp from "sharp";
import { getDb } from "@/lib/db";
import { lerFotoPorNome, nomeDaFotoLocal } from "@/lib/fotos-locais";
import { fetchSeguro } from "@/lib/rede-segura";

const MAX_BYTES = 15 * 1024 * 1024;

/**
 * Foto de uma oferta pelo proprio painel: o navegador nao deixa exportar a arte com imagem de
 * outro site. So aceita o id da oferta (nao um link qualquer) e baixa de endereco publico.
 */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("oferta") || "";
  const url = (getDb().prepare("SELECT imagem_url FROM ofertas WHERE id = ?").get(id) as { imagem_url: string } | undefined)?.imagem_url;
  if (!url) return NextResponse.json({ erro: "Essa oferta não tem foto." }, { status: 404 });
  try {
    let bytes = lerFotoPorNome(nomeDaFotoLocal(url))?.buf;
    if (!bytes) {
      const res = await fetchSeguro(url, { signal: AbortSignal.timeout(12_000), headers: { Accept: "image/*" } });
      if (!res.ok || Number(res.headers.get("content-length") || 0) > MAX_BYTES) throw new Error();
      bytes = Buffer.from(await res.arrayBuffer());
      if (bytes.length > MAX_BYTES) throw new Error();
    }
    const webp = await sharp(bytes, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(1400, 1400, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 95 })
      .toBuffer();
    return new Response(new Uint8Array(webp), { headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=3600" } });
  } catch {
    return NextResponse.json({ erro: "A loja não deixou baixar essa foto. Salve a imagem e use Enviar foto." }, { status: 502 });
  }
}
