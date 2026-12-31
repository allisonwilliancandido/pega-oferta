/** Parte do Estudio que so roda no navegador: baixa imagens e fontes, mede texto e gera a imagem final. */
import { CATEGORIAS } from "@/lib/estudio/dados";
import { FONTES, LARGURA, alturaDo, fonteCss, montarSvg, type EstadoArte, type Formato } from "@/lib/estudio/motor";
import { caixaVisivel, recortarFundoBranco } from "@/lib/estudio/recorte";

export interface Arte {
  estado: EstadoArte;
  categoria: number;
  layout: number;
  formato: Formato;
}

/** Foto de produto como o usuario mandou, para poder ligar e desligar o recorte. */
export interface FotoOriginal {
  blob: Blob;
  recortada: boolean;
}

const LADO_MAX = 1400;
const cache = new Map<string, Promise<string>>();

function lerBlob(blob: Blob): Promise<string> {
  return new Promise((ok, erro) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => erro(r.error);
    r.readAsDataURL(blob);
  });
}

/** Arquivo do painel em data URI: SVG usado como imagem nao carrega nada de fora dele. */
function comoDataUri(url: string): Promise<string> {
  if (!url || url.startsWith("data:")) return Promise.resolve(url);
  let p = cache.get(url);
  if (!p) {
    p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`Não deu para carregar ${url}`);
      return r.blob().then(lerBlob);
    });
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}

let fontes: Promise<string> | null = null;
function prepararFontes(): Promise<string> {
  fontes ??= Promise.all(
    FONTES.map(async (f, k) => {
      const uri = await comoDataUri(`/estudio/fonte-${k}.ttf`);
      const estilo = f.italico ? "italic" : "normal";
      const face = new FontFace(f.familia, `url(${uri})`, { weight: String(f.peso), style: estilo });
      document.fonts.add(await face.load());
      return `@font-face{font-family:"${f.familia}";font-weight:${f.peso};font-style:${estilo};src:url(${uri})}`;
    })
  ).then((r) => r.join(""));
  fontes.catch(() => (fontes = null));
  return fontes;
}

let ctx: CanvasRenderingContext2D | null = null;
function medir(texto: string, k: number): number {
  ctx ??= document.createElement("canvas").getContext("2d")!;
  ctx.font = fonteCss(k);
  return ctx.measureText(texto).width;
}

export async function gerarSvg({ estado, categoria, layout, formato }: Arte): Promise<string> {
  const usaFundo = layout >= 5;
  const [estiloFontes, img, produto, fundo] = await Promise.all([
    prepararFontes(),
    comoDataUri(estado.img),
    comoDataUri(estado.img ? "" : `/estudio/produto-${categoria}.webp`),
    comoDataUri(usaFundo && !estado.img ? `/estudio/fundo-${layout - 5}.webp` : ""),
  ]);
  return montarSvg({ estado: { ...estado, img }, categoria, layout, formato, medir, produto, fundo, estiloFontes });
}

export async function gerarImagem(arte: Arte, tipo: "image/png" | "image/jpeg", largura = LARGURA): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([await gerarSvg(arte)], { type: "image/svg+xml" }));
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    const cv = document.createElement("canvas");
    cv.width = largura;
    cv.height = Math.round((alturaDo(arte.formato) * largura) / LARGURA);
    cv.getContext("2d")!.drawImage(im, 0, 0, cv.width, cv.height);
    const blob = await new Promise<Blob | null>((r) => cv.toBlob(r, tipo, 0.92));
    if (!blob) throw new Error("O navegador não conseguiu gerar a imagem.");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function gerarBase64(arte: Arte, largura = LARGURA): Promise<string> {
  return lerBlob(await gerarImagem(arte, "image/jpeg", largura));
}

/** Reduz a foto e, se pedido, tira o fundo branco e a sobra em volta. */
export async function prepararFoto(blob: Blob, recortar: boolean): Promise<{ img: string; recortada: boolean }> {
  const bmp = await createImageBitmap(blob);
  const f = Math.min(1, LADO_MAX / Math.max(bmp.width, bmp.height));
  let cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(bmp.width * f));
  cv.height = Math.max(1, Math.round(bmp.height * f));
  let c = cv.getContext("2d", { willReadFrequently: true })!;
  c.drawImage(bmp, 0, 0, cv.width, cv.height);
  bmp.close();
  let recortada = false;
  if (recortar) {
    const px = c.getImageData(0, 0, cv.width, cv.height);
    recortada = recortarFundoBranco(px.data, cv.width, cv.height);
    if (recortada) {
      c.putImageData(px, 0, 0);
      const q = caixaVisivel(px.data, cv.width, cv.height);
      const corte = document.createElement("canvas");
      corte.width = q.w;
      corte.height = q.h;
      c = corte.getContext("2d")!;
      c.drawImage(cv, q.x, q.y, q.w, q.h, 0, 0, q.w, q.h);
      cv = corte;
    }
  }
  return { img: cv.toDataURL("image/webp", 0.92), recortada };
}

export function nomeArquivo(a: Pick<Arte, "categoria" | "formato">, layout: string) {
  return `${CATEGORIAS[a.categoria].n}-${layout}-${a.formato}`.toLowerCase();
}

export function baixar(blob: Blob, nome: string) {
  const a = document.createElement("a");
  const u = URL.createObjectURL(blob);
  a.href = u;
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 30_000);
}
