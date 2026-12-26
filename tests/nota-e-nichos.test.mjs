// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { notaOferta, descontoDaOferta } from "../src/lib/nota-oferta.ts";
import { classificarNichos } from "../src/lib/nichos.ts";

const base = {
  titulo: "Fone Bluetooth JBL Tune 520BT com Microfone",
  loja: "amazon",
  preco: 99.9,
  preco_antigo: 249.9,
  desconto_pct: 60,
  cupom: "JBL10",
  imagem_url: "https://m.media-amazon.com/foto.jpg",
};

test("oferta completa com 60% de desconto tira 100", () => {
  assert.equal(notaOferta(base).nota, 100);
});

test("desconto pesa metade da nota e para de crescer em 60%", () => {
  assert.equal(notaOferta({ ...base, desconto_pct: 90 }).nota, 100);
  const sem = notaOferta({ ...base, desconto_pct: 0, preco_antigo: null });
  assert.equal(sem.partes.find((p) => p.nome === "Desconto").pontos, 0);
  assert.equal(sem.nota, 40);
});

test("sem desconto informado, usa o preco antigo", () => {
  assert.equal(descontoDaOferta({ preco: 50, preco_antigo: 100, desconto_pct: null }), 50);
  assert.equal(descontoDaOferta({ preco: 50, preco_antigo: 40, desconto_pct: null }), 0);
});

test("oferta fraca fica abaixo do nivel Boas (60)", () => {
  const fraca = { titulo: "Kit", loja: "outra", preco: 10, preco_antigo: null, desconto_pct: 10, cupom: "", imagem_url: "" };
  assert.ok(notaOferta(fraca).nota < 60);
});

test("Shopee e AliExpress valem metade da loja", () => {
  assert.equal(notaOferta({ ...base, loja: "shopee" }).nota, 95);
});

test("nicho Brinquedos pega brinquedo e continua em Bebes", () => {
  const n = classificarNichos("LEGO City Caminhão de Bombeiros 60374");
  assert.ok(n.includes("brinquedos"));
  assert.ok(classificarNichos("Boneca Barbie Fashionista").includes("brinquedos"));
  assert.ok(classificarNichos("Brinquedo educativo infantil").includes("bebes"));
  assert.ok(!classificarNichos("Controle remoto para ar condicionado").includes("brinquedos"));
  assert.ok(!classificarNichos("Pistola Fixação Finca Pino").includes("brinquedos"));
});

test("celular Moto G/E/Edge nao entra em Carro & Moto", () => {
  for (const t of [
    "Smartphone Motorola Moto G06 256GB",
    'Smartphone Motorola Moto G37 5G - 64GB 4GB RAM, tela 6.7" - Rosa',
    "Celular Moto G 5G 128GB",
    "Smartphone Moto E14 64GB",
    "Motorola Moto Edge 50 Fusion",
  ]) {
    const n = classificarNichos(t);
    assert.ok(!n.includes("auto"), t);
    assert.ok(n.includes("celulares"), t);
  }
});

test("produto de moto e carro continua em Carro & Moto", () => {
  for (const t of [
    "Capacete Moto Texx Raptor Genesis",
    "Pneu Traseiro 90/90-18 Honda Cg Titan",
    "Capa para Moto Impermeável G",
    "Kit Limpeza Moto e Carro",
    "Suporte de Moto para Celular Moto G54",
  ]) assert.ok(classificarNichos(t).includes("auto"), t);
});
