// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  TOTAL_CODIGOS, assinaturaConfere, botaoUrl, codigoLivre, conviteValido, grupoDaOferta, lerPedido, linhaDePreco, linkDoAviso, maisPertoNaHora, normalizarCodigo, whatsappValido,
} from "../src/lib/direct/regras.ts";
import { extrairDesejo, ofertaServeAoPedido } from "../src/lib/casamento.ts";

test("codigo: nunca repete um em uso e avisa quando acabou", () => {
  const usados = new Set();
  for (let i = 0; i < TOTAL_CODIGOS; i++) {
    const c = codigoLivre(usados);
    assert.equal(normalizarCodigo(c), c);
    assert.ok(!usados.has(c));
    usados.add(c);
  }
  assert.equal(codigoLivre(usados), null);
  assert.equal(codigoLivre(new Set(), () => 0.9999999), "Y99");
  assert.equal(normalizarCodigo(" #k47 "), "K47");
  for (const v of ["K7", "A15", "S23", "K470", "", null]) assert.equal(normalizarCodigo(v), "");
});

test("no story: pedido recebe a oferta, conversa fica para a pessoa", () => {
  for (const t of ["QUERO", "quero", "Queroo", "eu quero!!", "qro", "quero esse tênis", "manda o link", "qual o valor?", "?", "quanto custa", "quero muito esse por favor", "Quero air fryer"])
    assert.equal(lerPedido(t, true).tipo, "quero", t);
  for (const t of ["que lindo", "❤️", "", "kkkk", "bom dia", "meu pedido não chegou"]) assert.equal(lerPedido(t, true).tipo, "nada", t);
  assert.deepEqual(lerPedido("quero air fryer até 300", true), { tipo: "busca", produto: "air fryer", precoMax: 300, certeza: true });
});

test("fora do story: codigo, busca, parar e conversa", () => {
  for (const t of ["K47", "k47", "quero o K47", "código k47", "me manda o link do k47 por favor"]) assert.deepEqual(lerPedido(t, false), { tipo: "codigo", codigo: "K47" }, t);
  assert.equal(lerPedido("quero monitor lg t35", false).tipo, "busca");
  assert.equal(lerPedido("quero", false).tipo, "quero");
  assert.equal(lerPedido("PARAR", false).tipo, "parar");
  assert.deepEqual(lerPedido("Oi, quero tênis até R$ 200", false), { tipo: "busca", produto: "tênis", precoMax: 200, certeza: true });
  assert.deepEqual(lerPedido("air fryer até 300", false), { tipo: "busca", produto: "air fryer", precoMax: 300, certeza: true });
  assert.deepEqual(lerPedido("tem air fryer?", false), { tipo: "busca", produto: "air fryer", precoMax: 0, certeza: false });
  for (const t of ["oi", "bom dia", "obrigada!", "quero falar com alguém", "meu pedido veio errado", "vocês são de onde?"]) assert.notEqual(lerPedido(t, false).tipo, "busca", t);
});

test("story achado pelo horario: o mais perto, ate 10 minutos", () => {
  const p = (publicado_em) => ({ publicado_em });
  const posts = [p("2026-12-31T20:00:00Z"), p("2026-12-31T21:00:05Z"), p("")];
  assert.equal(maisPertoNaHora("2026-12-31T21:00:20+0000", posts), posts[1]);
  assert.equal(maisPertoNaHora("2026-12-31T20:30:00Z", posts), null);
  assert.equal(maisPertoNaHora("", posts), null);
});

test("assinatura: so vale a certa, recente e com o corpo intacto", () => {
  const bytes = crypto.randomBytes(32);
  const segredo = `whsec_${bytes.toString("base64")}`;
  const agora = 1_800_000_000_000;
  const quando = String(agora / 1000);
  const corpo = '{"id":"evt_1"}';
  const assinar = (q) => `v1,${crypto.createHmac("sha256", bytes).update(`evt_1.${q}.${corpo}`).digest("base64")}`;
  const h = { id: "evt_1", quando, assinatura: assinar(quando) };
  assert.equal(assinaturaConfere(h, corpo, segredo, agora), true);
  assert.equal(assinaturaConfere({ ...h, assinatura: `v1,AAAA ${h.assinatura}` }, corpo, segredo, agora), true);
  assert.equal(assinaturaConfere(h, `${corpo} `, segredo, agora), false);
  assert.equal(assinaturaConfere(h, corpo, segredo, agora + 301_000), false);
  assert.equal(assinaturaConfere(h, corpo, "", agora), false);
  assert.equal(assinaturaConfere(h, corpo, "whsec_", agora), false);
  assert.equal(assinaturaConfere({ ...h, assinatura: null }, corpo, segredo, agora), false);
});

test("botoes cabem no limite do Instagram e o convite segue o nicho", () => {
  assert.ok([...botaoUrl("Um título de botão comprido demais", "https://x").title].length <= 20);
  const grupos = [{ nichos: ["moda"], link: "https://m", nome: "Moda" }, { nichos: ["tech"], link: "", nome: "Tech" }];
  assert.deepEqual(grupoDaOferta("fitness,moda", grupos, "https://g"), { link: "https://m", titulo: "Grupo Moda" });
  assert.equal(grupoDaOferta("tech", grupos, "https://g").link, "https://g");
  assert.equal(grupoDaOferta("tech", grupos, ""), null);
  assert.equal(linhaDePreco({ preco: 99.9, preco_antigo: 199.9, cupom: "LDB10" }), "R$ 99,90 (antes R$ 199,90) · cupom LDB10");
});

test("aviso no WhatsApp: a mensagem pronta e entendida pelo Pedidos VIP e so casa com preco menor", () => {
  const url = linkDoAviso("5511999998888", "Tênis Coca-Cola Daytona, Bege", 199.89);
  const texto = new URL(url).searchParams.get("text");
  const desejo = extrairDesejo(texto);
  assert.equal(desejo.precoMax, 199);
  assert.equal(ofertaServeAoPedido({ titulo: "Tênis Coca Cola Daytona Feminino Bege", preco: 180 }, desejo), true);
  assert.equal(ofertaServeAoPedido({ titulo: "Tênis Coca Cola Daytona Feminino Bege", preco: 199.9 }, desejo), false);
  assert.equal(linkDoAviso("", "x", 1), "");
  assert.equal(whatsappValido("(11) 99999-8888"), "5511999998888");
  assert.equal(whatsappValido("123"), "");
  assert.equal(conviteValido("https://chat.whatsapp.com/JMjiWSbagKv4bpUpL5vjCR"), "https://chat.whatsapp.com/JMjiWSbagKv4bpUpL5vjCR");
  assert.equal(conviteValido("https://chat.whatsapp.com.golpe.com/JMjiWSbagKv4bpUp"), "");
});
