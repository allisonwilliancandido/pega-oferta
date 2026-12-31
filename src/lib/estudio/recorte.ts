/**
 * Tira o fundo branco da foto de produto, para ela nao entrar na arte como um quadrado branco.
 * So apaga o branco ligado a borda: o branco de dentro do produto fica. Trabalha direto nos
 * pixels RGBA (canvas no navegador, Buffer nos testes).
 */
const BRANCO = 238;
/** Abaixo disso o pixel da beirada ja e produto; entre os dois, vira transparencia parcial. */
const BEIRADA = 190;
/** Diferenca maxima entre os canais: um creme ou azul claro nao conta como fundo. */
const MAX_COR = 14;

/** Devolve true se recortou. Foto sem fundo branco (ou que sumiria quase toda) fica como estava. */
export function recortarFundoBranco(px: Uint8ClampedArray | Uint8Array, larg: number, alt: number): boolean {
  const total = larg * alt;
  if (larg < 3 || alt < 3) return false;
  const claro = (i: number) => {
    const o = i * 4;
    if (px[o + 3] < 16) return true;
    const min = Math.min(px[o], px[o + 1], px[o + 2]);
    return min >= BRANCO && Math.max(px[o], px[o + 1], px[o + 2]) - min <= MAX_COR;
  };

  const borda: number[] = [];
  for (let x = 0; x < larg; x++) borda.push(x, (alt - 1) * larg + x);
  for (let y = 1; y < alt - 1; y++) borda.push(y * larg, y * larg + larg - 1);
  if (borda.filter(claro).length < borda.length * 0.7) return false;

  const fundo = new Uint8Array(total);
  const pilha = new Int32Array(total);
  let n = 0;
  const visitar = (i: number) => {
    if (!fundo[i] && claro(i)) {
      fundo[i] = 1;
      pilha[n++] = i;
    }
  };
  borda.forEach(visitar);
  let apagados = 0;
  while (n) {
    const i = pilha[--n];
    apagados++;
    const x = i % larg;
    if (x > 0) visitar(i - 1);
    if (x < larg - 1) visitar(i + 1);
    if (i >= larg) visitar(i - larg);
    if (i < total - larg) visitar(i + larg);
  }
  if (apagados > total * 0.95) return false;

  for (let i = 0; i < total; i++) {
    const o = i * 4;
    if (fundo[i]) {
      px[o + 3] = 0;
      continue;
    }
    const x = i % larg;
    const naBeirada =
      (x > 0 && fundo[i - 1]) || (x < larg - 1 && fundo[i + 1]) || (i >= larg && fundo[i - larg]) || (i < total - larg && fundo[i + larg]);
    if (!naBeirada) continue;
    const min = Math.min(px[o], px[o + 1], px[o + 2]);
    if (min <= BEIRADA) continue;
    // O branco misturado na beirada vira transparencia, e a cor volta a ser a do produto
    const a = Math.max(0.15, (255 - min) / (255 - BEIRADA));
    for (let k = 0; k < 3; k++) px[o + k] = Math.max(0, Math.min(255, Math.round((px[o + k] - (1 - a) * 255) / a)));
    px[o + 3] = Math.round(px[o + 3] * a);
  }
  return true;
}

/** Menor retangulo com alguma coisa visivel: tira a sobra em volta para o produto ocupar o espaco. */
export function caixaVisivel(px: Uint8ClampedArray | Uint8Array, larg: number, alt: number) {
  let x0 = larg;
  let y0 = alt;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < alt; y++) {
    for (let x = 0; x < larg; x++) {
      if (px[(y * larg + x) * 4 + 3] < 16) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      y1 = y;
    }
  }
  return x1 < 0 ? { x: 0, y: 0, w: larg, h: alt } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
