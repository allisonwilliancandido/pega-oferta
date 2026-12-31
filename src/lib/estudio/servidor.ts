/**
 * Desenha os modelos do Estudio no servidor, para o story automatico (sem navegador aberto).
 * Mesmo motor da tela; muda so quem mede o texto (opentype.js) e quem vira imagem (resvg).
 */
import fs from "node:fs";
import path from "node:path";
import { Resvg } from "@resvg/resvg-js";
import opentype from "opentype.js";
import sharp from "sharp";
import { FONTES, estadoPadrao, montarSvg } from "./motor";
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

/** Tamanho (%) da foto deitada em cada modelo: no tamanho cheio ela cobre os textos ao lado ou sai da arte. */
const LARGA = [100, 80, 76, 88];

/** Tira o fundo branco e a sobra em volta, como a tela do Estudio faz. */
async function recortar(png: Buffer): Promise<{ png: Buffer; recortada: boolean }> {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (!recortarFundoBranco(data, info.width, info.height)) return { png, recortada: false };
  const q = caixaVisivel(data, info.width, info.height);
  const saida = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .extract({ left: q.x, top: q.y, width: q.w, height: q.h })
    .png()
    .toBuffer();
  return { png: saida, recortada: true };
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
  const { png, recortada } = await recortar(foto);
  const { width = 1, height = 1 } = await sharp(png).metadata();
  const svg = montarSvg({
    estado: {
      ...estadoPadrao(categoria, layout),
      ...textosDoStory(oferta),
      cta: botao,
      ...(codigo ? { note: `Código ${codigo}  •  Link de afiliado  •  O preço pode mudar` } : {}),
      img: `data:image/png;base64,${png.toString("base64")}`,
      // Foto com fundo proprio entra como um quadrado: menor, para nao cobrir titulo e preco
      z: Math.min(recortada ? 100 : 82, width > height * 1.25 ? LARGA[layout] : 100),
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
