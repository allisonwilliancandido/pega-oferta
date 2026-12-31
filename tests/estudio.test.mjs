// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { recortarFundoBranco, caixaVisivel } from "../src/lib/estudio/recorte.ts";
import { descontoDe, estadoPadrao, montarSvg, precoFormatado } from "../src/lib/estudio/motor.ts";
import {
  MODELOS_ESTUDIO, caberNaRede, categoriaDosNichos, proximaOcorrencia, proximoDoRodizio, textosDaOferta, textosDoStory, tituloCurto, validarEstado, validarProjeto,
} from "../src/lib/estudio/regras.ts";

const H = 3_600_000;

/** Foto 20x20: fundo `fundo`, quadrado `dentro` do pixel 5 ao 14 e um miolo branco. */
function foto(fundo, dentro) {
  const px = new Uint8ClampedArray(20 * 20 * 4);
  for (let y = 0; y < 20; y++)
    for (let x = 0; x < 20; x++) {
      const produto = x >= 5 && x < 15 && y >= 5 && y < 15;
      const miolo = x >= 9 && x < 11 && y >= 9 && y < 11;
      px.set([...(miolo ? [255, 255, 255] : produto ? dentro : fundo), 255], (y * 20 + x) * 4);
    }
  return px;
}
const alfa = (px, x, y) => px[(y * 20 + x) * 4 + 3];

test("recorte: tira o branco de fora e mantem o branco de dentro do produto", () => {
  const px = foto([255, 255, 255], [200, 30, 30]);
  assert.equal(recortarFundoBranco(px, 20, 20), true);
  assert.equal(alfa(px, 0, 0), 0);
  assert.equal(alfa(px, 5, 5), 255);
  assert.equal(alfa(px, 9, 9), 255);
  assert.deepEqual(caixaVisivel(px, 20, 20), { x: 5, y: 5, w: 10, h: 10 });
});

test("recorte: foto com fundo colorido, ou toda branca, fica como estava", () => {
  const colorida = foto([90, 140, 200], [200, 30, 30]);
  assert.equal(recortarFundoBranco(colorida, 20, 20), false);
  assert.equal(alfa(colorida, 0, 0), 255);
  assert.equal(recortarFundoBranco(new Uint8ClampedArray(1600).fill(255), 20, 20), false);
});

test("precos: formato brasileiro e desconto", () => {
  assert.equal(precoFormatado("1299,9"), "R$ 1.299,90");
  assert.equal(precoFormatado("1.299"), "R$ 1.299,00");
  assert.equal(precoFormatado("grátis"), "grátis");
  assert.equal(descontoDe("399,90", "259,90"), "35%");
  assert.equal(descontoDe("100", "120"), "");
  assert.equal(descontoDe("", "120"), "");
});

test("svg: texto do usuario sai escapado e o formato muda a altura", () => {
  const p = { categoria: 4, layout: 0, medir: () => 500, produto: "", fundo: "", estiloFontes: "" };
  const estado = { ...estadoPadrao(4, 0), title: "<script>&" };
  const feed = montarSvg({ ...p, estado, formato: "feed" });
  assert.ok(feed.includes("&lt;SCRIPT&gt;&amp;") && !feed.includes("<SCRIPT"));
  assert.ok(feed.includes('height="1350" viewBox'));
  assert.ok(montarSvg({ ...p, estado, formato: "story" }).includes('height="1920" viewBox'));
});

test("titulo curto: corta na palavra e nao termina pendurado", () => {
  assert.equal(tituloCurto("Fone de Ouvido Bluetooth JBL Tune 520BT, Preto (Sem Fio)"), "Fone de Ouvido Bluetooth JBL");
  assert.equal(tituloCurto("Kit 3 Camisetas Básicas de Algodão"), "Kit 3 Camisetas Básicas");
  assert.equal(tituloCurto("Fritadeira Elétrica Air Fryer Mondial 4L"), "Fritadeira Elétrica Air Fryer");
  assert.equal(tituloCurto("Capa Protetora Impermeável para Sofá"), "Capa Protetora Impermeável");
});

test("oferta: so entra na arte o que a oferta diz", () => {
  const t = textosDaOferta({ titulo: "Air Fryer 4L", loja: "amazon", preco: 299.9, preco_antigo: 399.9, cupom: "CASA10" });
  assert.deepEqual(t, {
    title: "Air Fryer 4L", line: "Oferta na Amazon", a: "Cupom CASA10", b: "Economize R$ 100,00", c: "", old: "399,90", price: "299,90",
  });
  const sem = textosDaOferta({ titulo: "X", loja: "outra", preco: 10, preco_antigo: 5, cupom: "" });
  assert.deepEqual([sem.a, sem.b, sem.c, sem.old], ["", "", "", ""]);
});

test("categoria vem dos nichos, a mais especifica primeiro", () => {
  assert.equal(categoriaDosNichos("moda,fitness"), 9);
  assert.equal(categoriaDosNichos("celulares"), 4);
  assert.equal(categoriaDosNichos("livros"), 0);
  assert.equal(categoriaDosNichos(null), 0);
});

test("recorrencia: mantem o horario, pula o que perdeu e respeita a data de parar", () => {
  const t = Date.parse("2027-01-01T12:00:00Z");
  assert.equal(proximaOcorrencia(t, 0, t), null);
  assert.equal(proximaOcorrencia(t, 24, t + 5_000), t + 24 * H);
  assert.equal(proximaOcorrencia(t, 24, t + 75 * H), t + 96 * H);
  assert.equal(proximaOcorrencia(t, 24, t, t + 23 * H), null);
});

test("texto cabe na rede sem perder o link", () => {
  const link = "https://amzn.to/abc123";
  const r = caberNaRede("twitter", `${"palavra ".repeat(80)}\n${link}`);
  assert.ok([...r].length <= 280 && r.endsWith(link));
  assert.equal(caberNaRede("facebook", "oi"), "oi");
});

test("projeto: aceita o do Estudio 4.0 e recusa foto de fora ou cor quebrada", () => {
  const bom = estadoPadrao(4, 0);
  assert.ok(validarProjeto({ version: 4, category: 4, layout: 0, story: false, states: { "4-3": bom } }));
  assert.equal(validarEstado({ ...bom, img: "https://exemplo.com/a.png" }), null);
  assert.equal(validarEstado({ ...bom, accent: '"/><script>' }), null);
  assert.equal(validarProjeto({ version: 4, category: 44, layout: 0, story: false, states: {} }), null);
});

test("titulo: virgula de numero nao corta o nome no meio", () => {
  assert.equal(tituloCurto("Cafeteira Oster Inox 1,2L - 220V OCAF600"), "Cafeteira Oster Inox 1,2L");
  assert.equal(tituloCurto("Raid Repelente Elétrico, 2 Refis"), "Raid Repelente Elétrico");
});

test("rodizio: passa pelos quatro modelos, volta ao primeiro e aguenta historico invalido", () => {
  let m;
  const saiu = Array.from({ length: 5 }, () => (m = proximoDoRodizio(m)));
  assert.deepEqual(saiu, [...MODELOS_ESTUDIO, "impacto"]);
  assert.equal(proximoDoRodizio("apagado"), "impacto");
});

test("story automatico: cupom vai na linha de destaque; sem cupom, vai a loja", () => {
  const o = { titulo: "🔥 Whey 900g", loja: "mercadolivre", preco: 73, preco_antigo: 149, cupom: "LEVEAGORA35" };
  const com = textosDoStory(o);
  assert.equal(com.title, "Whey 900g");
  assert.equal(com.line, "Cupom LEVEAGORA35");
  assert.equal(com.a, "Oferta no Mercado Livre");
  assert.equal(textosDoStory({ ...o, cupom: "" }).line, "Oferta no Mercado Livre");
});
