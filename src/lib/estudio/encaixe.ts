/** Encaixa a foto do story automatico na area livre de cada modelo, sem ninguem olhando. */
import { lugarDaFoto } from "./motor.ts";

interface Caixa {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** Area livre no story 1080x1920: fora dela a foto cobre titulo, beneficios ou preco, ou sai da arte. */
const AREAS: Caixa[] = [
  { x1: 50, y1: 612, x2: 1030, y2: 1346 },
  { x1: 535, y1: 700, x2: 1036, y2: 1352 },
  { x1: 540, y1: 728, x2: 1050, y2: 1405 },
  { x1: 24, y1: 740, x2: 576, y2: 1432 },
];
/** Na Ficha a etiqueta de desconto fica no canto de cima da area. */
const TOPO_COM_ETIQUETA = 772;
/** Quanto a foto pode crescer alem do tamanho do modelo: produto deitado sobra espaco em cima e embaixo. */
const CRESCE = 1.1;
/** Produto apoiado na sombra. No Impacto a tarja do cupom o cobriria ali; no Recorte ele fica sobre a explosao do fundo. */
const APOIADO = [false, true, true, false];

/** Contorno do produto ja girado, em fracoes do lado maior da foto, com o centro em 0. */
export function contornoGirado(px: Uint8Array | Uint8ClampedArray, w: number, h: number, graus: number): Caixa {
  const a = (graus * Math.PI) / 180;
  const cos = Math.cos(a);
  const sen = Math.sin(a);
  const lado = Math.max(w, h);
  const c = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
  // So as pontas de cada linha importam: o resto esta entre elas
  const ponto = (x: number, y: number) => {
    const u = (x - w / 2) / lado;
    const v = (y - h / 2) / lado;
    const gx = u * cos - v * sen;
    const gy = u * sen + v * cos;
    c.x1 = Math.min(c.x1, gx);
    c.x2 = Math.max(c.x2, gx);
    c.y1 = Math.min(c.y1, gy);
    c.y2 = Math.max(c.y2, gy);
  };
  for (let y = 0; y < h; y++) {
    let e = 0;
    while (e < w && px[(y * w + e) * 4 + 3] < 40) e++;
    if (e === w) continue;
    let d = w - 1;
    while (px[(y * w + d) * 4 + 3] < 40) d--;
    for (const x of [e, d + 1]) {
      ponto(x, y);
      ponto(x, y + 1);
    }
  }
  return Number.isFinite(c.x1) ? c : { x1: -0.5, y1: -0.5, x2: 0.5, y2: 0.5 };
}

/** Ajustes x, y e z do estado da arte para o produto caber inteiro na area livre. */
export function encaixarFoto(contorno: Caixa, layout: number, categoria: number, comDesconto: boolean): { x: number; y: number; z: number } {
  const f = lugarDaFoto(layout, categoria, "story");
  const area = { ...AREAS[layout] };
  if (layout === 1 && comDesconto) area.y1 = TOPO_COM_ETIQUETA;
  const w = Math.min(f.w * CRESCE, (area.x2 - area.x1) / (contorno.x2 - contorno.x1), (area.y2 - area.y1) / (contorno.y2 - contorno.y1));
  const prender = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);
  const x = prender(f.x, area.x1 - contorno.x1 * w, area.x2 - contorno.x2 * w);
  const chao = area.y2 - contorno.y2 * w;
  const y = APOIADO[layout] ? chao : prender(f.y, area.y1 - contorno.y1 * w, chao);
  return { x: x - f.x, y: y - f.y, z: (w / f.w) * 100 };
}
