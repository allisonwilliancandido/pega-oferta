/**
 * Desenha os modelos do Estudio no servidor, para o story automatico (sem navegador aberto).
 * Mesmo motor da tela; muda so quem mede o texto (opentype.js) e quem vira imagem (resvg).
 */
import fs from "node:fs";
import path from "node:path";
import { Resvg } from "@resvg/resvg-js";
import opentype from "opentype.js";
import sharp from "sharp";
import { contornoGirado, encaixarFoto } from "./encaixe";
import { FONTES, descontoDe, estadoPadrao, lugarDaFoto, montarSvg } from "./motor";
import { caixaVisivel, recortarFundoBranco } from "./recorte";
import { MODELOS_ESTUDIO, categoriaDosNichos, textosDoStory, type DadosOferta, type ModeloEstudio } from "./regras";

const arquivos = FONTES.map((_, k) => path.join(process.cwd(), "public/estudio", `fonte-${k}.ttf`));
let fontes: opentype.Font[] | null = null;

function medir(texto: string, k: number): number {
  fontes ??= arquivos.map((a) => {
    const b = fs.readFileSync(a);
    return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer);
  });
  return fontes[k].getAdvanceWidth(texto, 100);
}

/** Tira o fundo branco e a sobra em volta, como a tela do Estudio faz. */
async function recortar(png: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (!recortarFundoBranco(data, info.width, info.height)) return png;
  const q = caixaVisivel(data, info.width, info.height);
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .extract({ left: q.x, top: q.y, width: q.w, height: q.h })
    .png()
    .toBuffer();
}

/** Story 1080x1920 em JPEG. A cor vem da categoria do produto. */
export async function gerarStoryEstudio(
  oferta: DadosOferta & { nichos?: string | null },
  modelo: ModeloEstudio,
  foto: Buffer,
  botao: string,
  codigo = ""
): Promise<Buffer> {
  const layout = MODELOS_ESTUDIO.indexOf(modelo);
  const categoria = categoriaDosNichos(oferta.nichos);
  const png = await recortar(foto);
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const textos = textosDoStory(oferta);
  const contorno = contornoGirado(data, info.width, info.height, lugarDaFoto(layout, categoria, "story").ang);
  const svg = montarSvg({
    estado: {
      ...estadoPadrao(categoria, layout),
      ...textos,
      cta: botao,
      ...(codigo ? { note: `Código ${codigo}  •  Link de afiliado  •  O preço pode mudar` } : {}),
      img: `data:image/png;base64,${png.toString("base64")}`,
      ...encaixarFoto(contorno, layout, categoria, Boolean(descontoDe(textos.old, textos.price))),
    },
    categoria,
    layout,
    formato: "story",
    medir,
    produto: "",
    fundo: "",
    estiloFontes: "",
  });
  const imagem = new Resvg(svg, { font: { fontFiles: arquivos, loadSystemFonts: false, defaultFontFamily: "DM Sans" } }).render().asPng();
  return sharp(imagem).flatten({ background: "#ffffff" }).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
}
