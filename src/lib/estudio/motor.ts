/**
 * Motor de desenho do Estudio: recebe os textos, cores e imagens e devolve o SVG da arte
 * (feed 1080x1350 ou story 1080x1920). Portado do Estudio LDB 4.0, com o mesmo resultado.
 * Sem DOM: quem chama passa a funcao que mede o texto e as imagens ja em data URI.
 */
import { CATEGORIAS, LOGO, type CategoriaEstudio } from "./dados.ts";

export type Formato = "feed" | "story";

export interface EstadoArte {
  title: string;
  line: string;
  a: string;
  b: string;
  c: string;
  old: string;
  price: string;
  cta: string;
  note: string;
  accent: string;
  color: string;
  ink: string;
  x: number;
  y: number;
  z: number;
  rot: number;
  /** Foto escolhida (data URI ou link do painel). Vazio = a imagem de exemplo da categoria. */
  img: string;
}

export const LAYOUTS = ["Impacto", "Ficha", "Noturno", "Recorte", "Conversa", "Achados", "Beleza", "Clube"];
/** Do 0 ao 3 sao ofertas (dividem os mesmos textos); do 4 ao 7 sao convites para o grupo. */
export const PRIMEIRO_CONVITE = 4;
export const LARGURA = 1080;
export const alturaDo = (f: Formato) => (f === "story" ? 1920 : 1350);

const ESCURA = "#351641";
const CREME = "#FFF7EE";
const CORAL = "#FF705C";
export const CORES = { escura: ESCURA, creme: CREME, coral: CORAL, laranja: "#ff912e" };

/** Fontes na ordem dos arquivos public/estudio/fonte-N.ttf. */
export const FONTES = [
  { familia: "DM Sans", peso: 700, italico: false },
  { familia: "Barlow Condensed", peso: 700, italico: true },
  { familia: "Barlow Condensed", peso: 700, italico: false },
  { familia: "Fraunces", peso: 700, italico: true },
  { familia: "DM Sans", peso: 400, italico: false },
];
export const fonteCss = (k: number) => `${FONTES[k].italico ? "italic " : ""}${FONTES[k].peso} 100px "${FONTES[k].familia}"`;

/** Oferta: a chave e a mesma nos quatro layouts. Convite: cada layout tem os proprios textos. */
export const chaveEstado = (categoria: number, layout: number) => `${categoria}-${Math.max(3, layout)}`;

const AVISO_GRUPO = "O grupo inclui links de afiliada.";

export function estadoPadrao(categoria: number, layout: number): EstadoArte {
  const c = CATEGORIAS[categoria];
  const base = {
    x: 0, y: 0, z: 100, rot: 0, img: "", c: "", old: "", price: "",
    accent: categoria ? c.col : CORAL, color: ESCURA, ink: CREME,
  };
  if (layout < PRIMEIRO_CONVITE) {
    return {
      ...base, title: c.title, line: c.line, a: c.a, b: c.b, c: c.c, old: c.old, price: c.price,
      cta: "Ver oferta", note: "Link de afiliada  •  Preço sujeito a alteração",
    };
  }
  if (layout === 4) {
    return { ...base, title: "Clube de", line: "ofertas", a: c.desc, b: "Receba no WhatsApp", cta: "Entrar no grupo", note: AVISO_GRUPO };
  }
  if (layout === 5) {
    return {
      ...base, title: "OFERTAS", line: "No seu WhatsApp", a: categoria ? c.desc : "Amazon, Mercado Livre e Natura", b: "",
      cta: "Entrar no grupo", note: AVISO_GRUPO, color: CORAL, ink: ESCURA,
    };
  }
  if (layout === 6) {
    const natura = categoria === 1;
    return {
      ...base, title: "Achados de", line: categoria ? c.n.toLowerCase() : "hoje",
      a: natura ? "Cupons e ofertas da" : "Cupons e ofertas", b: natura ? "Natura no WhatsApp." : "no WhatsApp.",
      cta: "Entrar no grupo", note: AVISO_GRUPO,
    };
  }
  return { ...base, title: "Clube de", line: "ofertas", a: "Receba cupons e", b: "achados no WhatsApp.", cta: "Quero entrar", note: AVISO_GRUPO };
}

export interface PedidoArte {
  estado: EstadoArte;
  categoria: number;
  layout: number;
  formato: Formato;
  /** Largura do texto a 100px na fonte `k`. */
  medir: (texto: string, k: number) => number;
  /** Imagens em data URI: a de exemplo da categoria e o fundo do convite. */
  produto: string;
  fundo: string;
  /** Regras @font-face com as fontes embutidas (o SVG como imagem nao le arquivo de fora). */
  estiloFontes: string;
}

const esc = (a: string) =>
  String(a)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "");

/** Icone redondo da categoria. */
function avatar(c: CategoriaEstudio, x: number, y: number, r: number): string {
  const icone = c.icon.replace('width="100%" height="100%"', `width="${r}" height="${r}"`);
  return `<g transform="translate(${x} ${y})"><clipPath id="circleAvatar"><circle cx="${r / 2}" cy="${r / 2}" r="${r / 2}"/></clipPath><g clip-path="url(#circleAvatar)">${icone}</g></g>`;
}

// ---------- Precos ----------

const semCifrao = (v: string) => (v || "").trim().replace(/^R\$\s*/i, "");

export function numeroDoPreco(v: string): number {
  const t = semCifrao(v);
  return Number(t.includes(",") || /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, "").replace(",", ".") : t);
}

export function precoFormatado(v: string): string {
  if (!v) return "";
  if (!/^\d/.test(semCifrao(v)) || !Number.isFinite(numeroDoPreco(v))) return v;
  return `R$ ${numeroDoPreco(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Percentual arredondado, como no resto do sistema (mensagens, vitrine e bio). "" quando os precos nao dao um desconto de verdade. */
export function descontoDe(old: string, price: string): string {
  const off = Math.round(100 * (1 - numeroDoPreco(price) / numeroDoPreco(old)));
  return off > 0 && off < 100 && numeroDoPreco(price) > 0 ? `${off}%` : "";
}

// ---------- Convites com fundo pronto (Achados, Beleza e Clube) ----------

function convite(i: number, p: PedidoArte): string {
  const d = p.estado;
  const c = CATEGORIAS[p.categoria];
  const s = p.formato === "story";
  const h = alturaDo(p.formato);
  const v = [d.title, d.line, d.a, d.b, d.cta, d.note];
  const topo = s ? 0 : [-226, -285, -265][i];
  let b = `<image xlink:href="${d.img || p.fundo}" width="1080" height="${d.img ? h : 1920}" y="${d.img ? 0 : topo}" preserveAspectRatio="xMidYMid slice"/>`;
  if (i === 1 && p.categoria !== 1 && !d.img) {
    const o = s ? 0 : -285;
    b = `<rect width="1080" height="${h}" fill="${d.accent}"/><circle cx="180" cy="${810 + o}" r="759" fill="#fff7ee"/><circle cx="1115" cy="${1175 + o}" r="492" fill="${d.accent}"/><image xlink:href="${p.produto}" x="545" y="${807 + o}" width="606" height="606" transform="rotate(10 848 ${1110 + o})"/>`;
  }
  const rect = (x: number, y: number, w: number, ht: number, col: string) => {
    b += `<rect x="${x}" y="${y}" width="${w}" height="${ht}" rx="${Math.min(42, ht / 2)}" fill="${col}"/>`;
  };
  const logo = (x: number, y: number, w: number) => {
    b += `<g transform="translate(${x} ${y}) scale(${w / 260})">${LOGO[i ? 0 : 1]}</g>`;
  };
  const txt = (j: number, x: number, y: number, w: number, z: number, col: string, estilo: "" | "left" | "italic" | "3d" = "") => {
    const f = estilo === "italic" ? 1 : 0;
    const size = Math.min(z, (w * 100) / Math.max(1, p.medir(v[j], f)));
    b += `<text x="${x}" y="${y}" text-anchor="${estilo === "left" ? "start" : "middle"}" fill="${col}" font-family="${FONTES[f].familia}" font-weight="700" font-size="${size}" ${f ? 'font-style="italic" ' : ""}${estilo === "3d" ? 'stroke="#76143e" stroke-width="19" stroke-linejoin="round" paint-order="stroke" ' : ""}>${esc(v[j])}</text>`;
  };
  const botao = (x: number, y: number, w: number, ht: number) => {
    rect(x, y, w, ht, d.color);
    txt(4, x + w / 2 - ht * 0.25, y + ht * 0.68, w - ht * 1.63, ht * 0.53, d.ink);
    b += `<path transform="translate(${x + w - ht * 0.57} ${y + ht / 2}) scale(${ht / 100})" fill="none" stroke="${d.ink}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" d="M-18 0H15M2 -13L15 0L2 13"/>`;
  };

  if (i === 0) {
    logo(394, s ? 242 : 42, 292);
    txt(0, 540, s ? 1285 : 938, 952, s ? 315 : 252, CREME, "italic");
    txt(1, 540, s ? 1367 : 1012, 960, 82, CREME);
    txt(2, 540, s ? 1436 : 1082, 941, 48, CREME);
    botao(160, s ? 1480 : 1123, 760, 113);
    txt(5, 540, s ? 1651 : 1293, 938, 33, CREME);
  } else if (i === 1) {
    const o = s ? 0 : -285;
    logo(65, 427 + o, 356);
    txt(0, 44, 709 + o, 590, 109, ESCURA, "left");
    txt(1, 37, 883 + o, p.categoria === 1 ? 668 : 520, 222, "#d63b00", "left");
    txt(2, 49, 986 + o, 550, 52, ESCURA, "left");
    txt(3, 49, 1047 + o, 551, 52, ESCURA, "left");
    botao(45, 1100 + o, 511, 95);
    txt(5, 49, 1251 + o, 505, 31, ESCURA, "left");
  } else {
    const a = s ? 269 : 55;
    rect(347, a + 10, 386, 149, "#a54021");
    rect(347, a, 386, 149, CREME);
    logo(393, a + 19, 294);
    const yy = s ? 640 : 400;
    b += `<g transform="rotate(-7 540 ${yy})"><g id="titulo">`;
    txt(0, 540, yy, 840, 190, CREME, "3d");
    txt(1, 540, yy + 166, 890, 229, CREME, "3d");
    b += '</g><use xlink:href="#titulo" y="16"/><use xlink:href="#titulo" y="8"/><use xlink:href="#titulo"/></g>';
    const q = s ? 0 : -318;
    txt(2, 540, 1301 + q, 825, 70, ESCURA);
    txt(3, 540, 1377 + q, 925, 70, ESCURA);
    botao(205, 1426 + q, 670, 121);
    txt(5, 540, 1612 + q, 860, 36, ESCURA);
  }
  if (p.categoria && !(p.categoria === 1 && i === 1)) b += avatar(c, 892, s ? 249 : 65, 120);
  return b;
}

// ---------- Ofertas (Impacto, Ficha, Noturno, Recorte) e o convite Conversa ----------

/** Centro, largura e giro da foto em cada modelo de oferta, antes dos ajustes de x, y, z e rot. */
export function lugarDaFoto(layout: number, categoria: number, formato: Formato): { x: number; y: number; w: number; ang: number } {
  const ext = formato === "story" ? 150 : 0;
  const yy = formato === "story" ? 285 : 0;
  return [
    { x: 534, y: 689 + yy, w: (categoria === 4 ? 683 : 624) + ext * 0.72, ang: -8 },
    { x: 783, y: 736 + yy, w: 527 + ext * 0.3, ang: 9 },
    { x: 787, y: 781 + yy, w: 574 + ext * 0.41, ang: -11 },
    { x: 286, y: 810 + yy, w: 549 + ext * 0.28, ang: -9 },
  ][layout];
}

function desenho(ped: PedidoArte): string {
  const d = ped.estado;
  const l = ped.layout;
  const s = ped.formato === "story";
  const h = alturaDo(ped.formato);
  const c = CATEGORIAS[ped.categoria];
  const p = d.accent;
  const shift = s ? 210 : 0;
  const ext = s ? 150 : 0;
  const bottom = ext + shift;
  const yy = shift + ext / 2;
  const claro = "#fffdf9";
  let b = "";
  const add = (x: string) => {
    b += x;
  };
  type Ancora = "start" | "middle" | "end";
  const rect = (x: number, y: number, w: number, ht: number, fill: string, r = 0, opt = "") =>
    add(`<rect x="${x}" y="${y}" width="${w}" height="${ht}" rx="${r}" fill="${fill}" ${opt}/>`);
  const circ = (x: number, y: number, r: number, f: string, opt = "") => add(`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${opt}/>`);
  const path = (t: string, f: string, opt = "") => add(`<path d="${t}" fill="${f}" ${opt}/>`);
  const largura = (str: string, k = 0) => Math.max(ped.medir(str, k) / 100, 0.01);
  /** Texto que encolhe para caber em `w`. */
  const tx = (str: string, x: number, y: number, w: number, z: number, fill = ESCURA, k = 0, ancora: Ancora = "start", extra = "") => {
    if (!str) return;
    const size = Math.min(w / largura(str, k), z);
    add(`<text x="${x}" y="${y}" font-size="${size}" font-family="${FONTES[k].familia}" font-weight="${FONTES[k].peso}" ${FONTES[k].italico ? 'font-style="italic"' : ""} text-anchor="${ancora}" fill="${fill}" ${extra}>${esc(str)}</text>`);
  };
  const girar = (ang: number, x: number, y: number, fn: () => void) => {
    add(`<g transform="rotate(${ang} ${x} ${y})">`);
    fn();
    add("</g>");
  };
  const estrela = (x: number, y: number, r: number, n: number, f: string, prop = 0.81) =>
    path(
      Array.from({ length: n * 2 }, (_, i) => {
        const a = (i * Math.PI) / n;
        const m = i % 2 ? prop * r : r;
        return `${i ? "L" : "M"}${x + m * Math.cos(a)} ${y + m * Math.sin(a)}`;
      }).join(" ") + "Z",
      f
    );
  const produto = (x0: number, y0: number, w0: number, ang = 0) => {
    const x = x0 + d.x;
    const y = y0 + d.y;
    const w = (w0 * d.z) / 100;
    girar(ang + d.rot, x, y, () =>
      add(`<image xlink:href="${d.img || ped.produto}" x="${x - w / 2}" y="${y - w / 2}" width="${w}" height="${w}" preserveAspectRatio="xMidYMid meet"/>`)
    );
  };
  const fotoDaOferta = () => {
    const f = lugarDaFoto(l, ped.categoria, ped.formato);
    produto(f.x, f.y, f.w, f.ang);
  };
  const sombra = (x: number, y: number, w: number) => add(`<ellipse fill="url(#shadow)" cx="${x}" cy="${y}" rx="${w}" ry="60"/>`);
  const topo = (neg = false) => {
    const nome = c.n.toUpperCase();
    add(`<g transform="translate(65 ${55 + shift}) scale(.86)">${LOGO[neg ? 1 : 0]}</g>`);
    const w = largura(nome) * 29 + 122;
    rect(1015 - w, 57 + shift, w, 77, neg ? "#ffffff" : ESCURA, 39, `opacity="${neg ? 0.13 : 0.075}"`);
    add(avatar(c, 1023 - w, 65 + shift, 61));
    tx(nome, 1099 - w, 106 + shift, w - 100, 29, neg ? CREME : ESCURA);
  };
  const botao = (x: number, y: number, w: number, ht = 100) => {
    if (!d.cta) return;
    rect(x, y, w, ht, d.color, ht / 2);
    tx(d.cta, x + (w - 54) / 2, y + ht * 0.64, w - 117, ht * 0.43, d.ink, 0, "middle");
    path("M-18 0H15M2 -13L15 0L2 13", "none", `stroke="${d.ink}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" transform="translate(${x + w - 54} ${y + ht / 2})"`);
  };
  const promo = descontoDe(d.old, d.price);
  const preco = (x: number, y: number, w: number, z: number, f = ESCURA) => {
    if (d.old && d.price) {
      const t = precoFormatado(d.old);
      const ww = Math.min(largura(t) * 36, w);
      tx(t, x, y - 18, ww, 36, f, 0, "start", 'opacity=".76"');
      rect(x - 1, y - 33, ww + 3, 3, f);
    }
    tx(precoFormatado(d.price || d.old), x, y + z * 0.83, w, z, f, 0, "start", 'letter-spacing="-2"');
  };
  const selo = (x: number, y: number, r: number, fill: string, ink = ESCURA) => {
    if (!promo) return;
    girar(-11, x, y, () => {
      estrela(x, y, r, 19, fill, 0.89);
      tx(promo, x, y + 10, 1.47 * r, 0.75 * r, ink, 2, "middle");
      tx("OFF", x, y + 0.46 * r, r, 0.32 * r, ink, 0, "middle");
    });
  };
  const rodape = (f = ESCURA) => tx(d.note, 540, 1292 + bottom, 918, s ? 34 : 28, f, 4, "middle");
  const beneficios = [d.a, d.b, d.c].filter(Boolean);
  const titulo = d.title.toUpperCase();
  const linha = d.line.toUpperCase();

  add(`<defs>
<radialGradient id="shadow"><stop stop-color="#17051d" stop-opacity=".34"/><stop offset="1" stop-color="#17051d" stop-opacity="0"/></radialGradient>
<radialGradient id="halo"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<radialGradient id="beam"><stop stop-color="${p}" stop-opacity=".95"/><stop offset=".59" stop-color="${p}" stop-opacity=".37"/><stop offset="1" stop-color="${p}" stop-opacity="0"/></radialGradient>
<linearGradient id="wash" x1=".1" x2=".75" y1=".9" y2=".1"><stop stop-color="${p}"/><stop offset="1" stop-color="#fffbf5" stop-opacity=".9"/></linearGradient>
</defs>`);

  if (l === 0) {
    rect(0, 0, 1080, h, p);
    rect(0, 0, 1080, h, "url(#wash)");
    circ(490, 665 + yy, 520, "url(#halo)");
    topo();
    tx(titulo, 531, 376 + shift, 952, 256, ESCURA, 1, "middle");
    add(`<g transform="translate(540 ${673 + yy}) rotate(-17)" fill="none" stroke="white" stroke-width="3" opacity=".84"><ellipse rx="593" ry="173"/><ellipse rx="593" ry="196"/></g>`);
    estrela(103, 666 + yy, 43, 4, ESCURA, 0.24);
    estrela(927, 501 + yy, 39, 4, ESCURA, 0.22);
    sombra(530, 982 + bottom, 358);
    fotoDaOferta();
    selo(887, 822 + yy, 123, ESCURA, CREME);
    girar(-5, 208, 927 + bottom, () => {
      const w = Math.min(503, largura(d.line) * 43 + 70);
      if (d.line) rect(63, 865 + bottom, w, 77, ESCURA, 10);
      tx(d.line, 93, 918 + bottom, w - 60, 43, CREME);
    });
    rect(40, 994 + bottom, 1000, 236, claro, 42);
    preco(86, 1090 + bottom, 488, 105);
    botao(603, 1058 + bottom, 387, 110);
    rodape();
  } else if (l === 1) {
    rect(0, 0, 1080, h, claro);
    rect(0, 0, 1080, h, p, 0, 'opacity=".085"');
    topo();
    tx(titulo, 61, 295 + shift, 947, 148, ESCURA, 0, "start", 'letter-spacing="-3"');
    const ww = Math.min(largura(linha, 2) * 131 + 68, 940);
    if (linha) rect(65, 329 + shift, ww, 140, p, 6);
    tx(linha, 90, 438 + shift, ww - 54, 131, ESCURA, 2);
    rect(65, 553 + yy, 950, 390, p, 38);
    beneficios.forEach((v, j) => {
      const y = 607 + yy + j * 97;
      rect(91, y, 428, 86, "#ffffffbc", 19);
      tx(`0${j + 1}`, 91 + 26, y + 57, 50, 39, ESCURA, 2, "start", 'opacity=".6"');
      tx(v, 91 + 98, y + 55, 428 - 124, 34, ESCURA);
    });
    sombra(768, 976 + bottom, 305);
    fotoDaOferta();
    if (promo) {
      girar(6, 905, 509 + shift, () => {
        rect(786, 475 + shift, 229, 75, ESCURA, 40);
        tx(`${promo} OFF`, 901, 527 + shift, 195, 40, CREME, 0, "middle");
      });
    }
    preco(68, 1080 + bottom, 513, 110);
    botao(607, 1056 + bottom, 405, 112);
    rect(65, 1227 + bottom, 950, 2, ESCURA, 0, 'opacity=".22"');
    rodape();
  } else if (l === 2) {
    rect(0, 0, 1080, h, "#1b1026");
    circ(849, 787 + yy, 651, "url(#beam)");
    add(`<g transform="translate(802 ${694 + yy}) rotate(28)" fill="none" stroke="${p}">`);
    for (let i = 0; i < 11; i++) add(`<ellipse rx="${295 + i * 18}" ry="${413 + i * 22}" stroke-opacity="${0.65 - i * 0.052}" stroke-width="2"/>`);
    add("</g>");
    topo(true);
    tx(titulo, 60, 342 + shift, 940, 184, CREME, 1);
    tx(linha, 61, 492 + shift, 850, 150, p, 1);
    beneficios.forEach((v, j) => {
      const y = 598 + yy + j * 81;
      circ(82, y - 12, 17, p);
      path(`M73 ${y - 12}l7 7 12 -15`, "none", 'stroke="#23162e" stroke-width="5" stroke-linecap="round"');
      tx(v, 120, y, 335, 38, CREME);
    });
    sombra(773, 1028 + bottom, 311);
    fotoDaOferta();
    preco(66, 900 + bottom, 470, 98, CREME);
    if (promo) {
      rect(66, 1020 + bottom, 224, 62, p, 32);
      tx(`${promo} OFF`, 178, 1065 + bottom, 195, 39, ESCURA, 0, "middle");
    }
    if (d.color.toLowerCase() === ESCURA && d.cta) rect(61, 1117 + bottom, 956, 109, p, 56);
    botao(64, 1120 + bottom, 950, 103);
    rodape(CREME);
  } else if (l === 3) {
    rect(0, 0, 1080, h, CREME);
    circ(188, 788 + yy, 460, p);
    estrela(130, 891 + yy, 318, 23, ESCURA, 0.58);
    topo();
    girar(-4, 540, 298 + shift, () => {
      rect(49, 204 + shift, 980, 161, ESCURA, 3);
      tx(titulo, 540, 336 + shift, 929, 158, CREME, 2, "middle");
    });
    tx(d.line, 1009, 502 + shift, 715, 121, ESCURA, 3, "end");
    sombra(296, 1055 + bottom, 329);
    fotoDaOferta();
    selo(833, 718 + yy, 145, p);
    preco(600, 980 + bottom, 421, 92);
    rect(0, 1110 + bottom, 1080, h - 1110 - bottom, p);
    botao(179, 1141 + bottom, 722, 94);
    rodape();
  } else {
    rect(0, 0, 1080, h, p);
    circ(540, 645 + yy, 644, "url(#halo)");
    for (let i = 0; i < 6; i++) circ(540, 710 + yy, 399 + i * 41, "none", 'stroke="white" stroke-width="3" opacity=".52"');
    topo();
    tx(d.title, 540, 296 + shift, 900, 163, ESCURA, 0, "middle", 'letter-spacing="-4"');
    tx(linha, 540, 468 + shift, 930, 211, ESCURA, 1, "middle");
    const cy = 760 + yy;
    girar(-8, 540, cy, () => {
      rect(339, cy - 262, 414, 535, ESCURA, 53);
      rect(352, cy - 249, 388, 509, claro, 43);
      rect(482, cy - 232, 127, 23, ESCURA, 16);
      circ(550, cy, 171, p);
      produto(546, cy + 5, 423 + ext * 0.6, 5);
    });
    girar(6, 840, cy - 110, () => {
      rect(717, cy - 161, 283, 107, ESCURA, 52);
      tx(c.n, 859, cy - 91, 222, 44, CREME, 0, "middle");
    });
    girar(-5, 277, cy + 115, () => {
      rect(55, cy + 65, 505, 104, claro, 51);
      tx(d.b, 307, cy + 130, 437, 41, ESCURA, 0, "middle");
    });
    estrela(160, cy - 120, 56, 4, ESCURA, 0.2);
    estrela(890, cy + 105, 58, 4, ESCURA, 0.2);
    tx(d.a, 540, 1095 + bottom, 953, 46, ESCURA, 0, "middle");
    botao(165, 1132 + bottom, 750, 108);
    rodape();
  }
  return b;
}

export function montarSvg(p: PedidoArte): string {
  const h = alturaDo(p.formato);
  const miolo = p.layout <= PRIMEIRO_CONVITE ? desenho(p) : convite(p.layout - 5, p);
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${LARGURA}" height="${h}" viewBox="0 0 ${LARGURA} ${h}"><style>${p.estiloFontes}</style>${miolo}</svg>`;
}
