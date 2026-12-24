// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cupomConfiavel,
  descricaoPublicaCupom,
  extrairCupom,
  extrairCupomDeAviso,
} from "../src/lib/cupom-texto.ts";
import { precoAntigoConfiavel } from "../src/lib/preco.ts";

/** Mensagens reais do grupo espelhado (2026-12-22). [mensagem, codigo] */
const ofertas = [
  ["Tênis Nike Revolution 8\n\nDe R$499 | Por *R$269* 💵\n\n`Cupom: COR10` ⚠️", "COR10"],
  ["Meias Puma\n\nPor *R$44* 💵\n\n`Cupom: SEUCUPOM OU VEMPROMELI` ⚠️", "SEUCUPOM"],
  ["Perfume\n\n`Cupom: MELHORNATAL + ATIVE 5% OFF` ⚠️", "MELHORNATAL"],
  ["Shorts Fila\n\n`Cupom: 15TREINO` ⚠️", "15TREINO"],
  ["Relógio Mormaii MO203LG/8R 10 ATM\n\nPor *R$130* 💵\n\nAtive o cupom de 25% OFF ⚠️\n\n🛒 Achado no Mercado Livre", ""],
  ["Perfume Lattafa\n\nPor *R$254* 💵\n\n`Cupom: ATIVE R$7 OFF NA PÁGINA` ⚠️\n\n🛒 Achado no Mercado Livre", ""],
  ["Fone R$ 99 com codigo promocional VALE10", "VALE10"],
  ["Fone R$ 99, use o cupom abaixo:\n\nVALE10", "VALE10"],
  ["Fone R$ 99, use MELI20 no carrinho", "MELI20"],
  ["🏷️ MELI20", "MELI20"],
  ["🏷️ TENIS NIKE por R$ 99", ""],
  ["CUPOM AUTOMÁTICO na página, por R$ 99", ""],
  ["Relógio IP68 com cupom na página, por R$ 99", ""],
];
for (const [msg, codigo] of ofertas) test(`oferta ${JSON.stringify(msg)}`, () => assert.equal(extrairCupom(msg), codigo));

const avisos = [
  ["Tablet Positivo Vision TAB10 128GB\n\nDe R$1.475 | Por *R$970* 💵", ""],
  ["🏃 *CORREEE* 🔥\n\nCamiseta New York Yankees\n\nDe R$129 | Por *R$44* 💵", ""],
  ["Óculos Esportivo de Sol UV400\n\nDe R$59 | Por *R$39* 💵", ""],
  ["Relógio Opk Quartz IP67\n\nDe R$240 | Por *R$76* 💵", ""],
  ["🔥 MELI20 com R$ 20 OFF acima de R$ 100", "MELI20"],
  ["CUPOM AMAZON LIBERADO\n\n`VEMNATAL`\n\nR$ 30 de desconto", "VEMNATAL"],
  ["*CORREEE* que o desconto acaba", ""],
];
for (const [msg, codigo] of avisos) test(`aviso ${JSON.stringify(msg)}`, () => assert.equal(extrairCupomDeAviso(msg), codigo));

test("cupom salvo errado nao vai para a vitrine", () => {
  assert.equal(cupomConfiavel("MO203LG", "Relógio Mormaii MO203LG/8R 10 ATM"), false);
  assert.equal(cupomConfiavel("TAB10", "Tablet Positivo Vision TAB10 128GB De R$1.475"), false);
  assert.equal(cupomConfiavel("CORREEE", "🏃 *CORREEE* 🔥 Camiseta"), false);
  assert.equal(cupomConfiavel("ATIVE", "Perfume Lattafa"), false);
  assert.equal(cupomConfiavel("IP68", "Relógio"), false);
  assert.equal(cupomConfiavel("MELHORNATAL", "Perfume Rabanne"), true);
  assert.equal(cupomConfiavel("MELI20", "Cupom MELI20 com R$ 20 OFF"), true);
});

test("descricao publica sem emoji, marcacao nem preco", () => {
  assert.equal(
    descricaoPublicaCupom("Tablet Positivo Vision TAB10 128GB De R$1.475 | Por *R$970* 💵 🛒 Achado no Merc"),
    "Tablet Positivo Vision TAB10 128GB"
  );
  assert.equal(descricaoPublicaCupom("R$ 100 de desconto acima de R$ 799"), "R$ 100 de desconto acima de R$ 799");
  assert.equal(descricaoPublicaCupom("Achado aleatório ‼"), "");
  assert.equal(descricaoPublicaCupom("Achado aleatório de cozinha"), "Achado aleatório de cozinha");
});

test("preco antigo da fonte", () => {
  const moto = 'Smartphone Moto G37 5G - 64GB, Bateria de 5200 mAh e tela 6.7"';
  assert.equal(precoAntigoConfiavel(moto, 879.12, 5200), null);
  assert.equal(precoAntigoConfiavel(moto, 899, 2199), 2199);
  assert.equal(precoAntigoConfiavel("Ar-condicionado 12.000 BTUs", 2100, 12000), null);
  assert.equal(precoAntigoConfiavel("Kit Relógio Carteira Cinto", 89, 299), 299);
  assert.equal(precoAntigoConfiavel("Fone", 10, 500), null);
  assert.equal(precoAntigoConfiavel("Fone", 100, 0), null);
  assert.equal(precoAntigoConfiavel("Fone", 0, 100), null);
});
