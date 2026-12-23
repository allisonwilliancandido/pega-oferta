// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { tituloBateComPedido, ofertaServeAoPedido, extrairDesejo } from "../src/lib/casamento.ts";

test("casamento: junta e separa palavras, ignora acento e plural", () => {
  const casos = [
    ["Fritadeira Air Fryer Mondial 4L", "airfryer", true],
    ["Fritadeira AirFryer Mondial 4L", "air fryer", true],
    ["Smartphone Samsung Galaxy 128GB", "128 gb", true],
    ["Fone de Ouvido Bluetooth JBL", "fones de ouvido", true],
    ["Máquina de Lavar Brastemp", "maquina lavar", true],
    ["Geladeira Frost Free Consul", "geladera", true], // erro de digitacao
  ];
  for (const [titulo, pedido, esperado] of casos) {
    assert.equal(tituloBateComPedido(titulo, pedido), esperado, `${pedido} x ${titulo}`);
  }
});

test("casamento: nao confunde modelo, numero nem pedaco de palavra", () => {
  const casos = [
    ["iPhone 150 Pro", "iphone 15", false],
    ["Capa para iPhone 15", "iphone 15", true],
    ["Samsung Galaxy S23", "galaxy s24", false],
    ["Televisao 55 polegadas", "tv", false],
    ["Notebook Gamer", "note", false],
    ["Air Fryer Philips", "geladeira", false],
    ["", "air fryer", false],
    ["Air Fryer", "", false],
    ["Air Fryer", "de", false],
  ];
  for (const [titulo, pedido, esperado] of casos) {
    assert.equal(tituloBateComPedido(titulo, pedido), esperado, `${pedido} x ${titulo}`);
  }
});

test("oferta serve: produto e preco maximo", () => {
  const o = { titulo: "Air Fryer Mondial 4L", preco: 279.9 };
  assert.equal(ofertaServeAoPedido(o, { produto: "air fryer", precoMax: 300 }), true);
  assert.equal(ofertaServeAoPedido(o, { produto: "air fryer", precoMax: 250 }), false);
  assert.equal(ofertaServeAoPedido(o, { produto: "air fryer", precoMax: 0 }), true);
  assert.equal(ofertaServeAoPedido({ ...o, preco: 0 }, { produto: "air fryer", precoMax: 300 }), false);
});

test("pedido: le produto e preco", () => {
  const casos = [
    ["quero air fryer até 300", "air fryer", 300],
    ["Quero uma air fryer até R$ 300,00", "air fryer", 300],
    ["quero air fryer até 300 reais", "air fryer", 300],
    ["me avisa quando tiver iphone 15 abaixo de R$ 3.500,00", "iphone 15", 3500],
    ["avisa quando cair o preço do ps5", null, 0],
    ["procurando geladeira por até 2.499", "geladeira", 2499],
    ["quero fone bluetooth!", "fone bluetooth", 0],
  ];
  for (const [msg, produto, preco] of casos) {
    const d = extrairDesejo(msg);
    if (produto === null) {
      // nao precisa pegar, so nao pode inventar produto errado
      assert.ok(d === null || d.produto.length >= 3, msg);
      continue;
    }
    assert.ok(d, msg);
    assert.equal(d.produto.toLowerCase(), produto, msg);
    assert.equal(d.precoMax, preco, msg);
  }
});

test("pedido: conversa comum nao vira pedido", () => {
  for (const msg of ["quero saber o preço", "quero falar com você", "oi tudo bem", "quero ajuda"]) {
    assert.equal(extrairDesejo(msg), null, msg);
  }
});
