import { createHash } from "node:crypto";
import sharp from "sharp";

/** Serve a aba (16 a 48 px) e o atalho na tela inicial do celular. */
const LADO_PX = 180;

/** O endereco muda junto com a imagem: o navegador guarda o icone por muito tempo. */
export function enderecoDoIcone(dataUrl: string): string {
  if (!dataUrl) return "";
  return `/vitrine/icone?v=${createHash("sha256").update(dataUrl).digest("hex").slice(0, 12)}`;
}

/** Sempre sai em PNG: um SVG enviado pelo painel nao vai para o publico como arquivo que roda codigo. */
export async function iconeEmPng(dataUrl: string): Promise<Buffer | null> {
  const base64 = /^data:image\/[a-z0-9.+-]+;base64,(.+)$/is.exec(dataUrl)?.[1];
  if (!base64) return null;
  try {
    return await sharp(Buffer.from(base64, "base64"))
      .resize(LADO_PX, LADO_PX, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
  } catch {
    return null;
  }
}
