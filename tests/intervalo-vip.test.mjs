// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizarIntervaloVip, intervaloVipValido, segundosQueFaltam } from "../src/lib/intervalo-vip.ts";

test("normaliza o intervalo: padrao, limites e arredondamento", () => {
  assert.equal(normalizarIntervaloVip(undefined), 20);
  assert.equal(normalizarIntervaloVip("abc"), 20);
  assert.equal(normalizarIntervaloVip(""), 20);
  assert.equal(normalizarIntervaloVip("45"), 45);
  assert.equal(normalizarIntervaloVip(0), 0);
  assert.equal(normalizarIntervaloVip(-5), 0);
  assert.equal(normalizarIntervaloVip(99999), 3600);
  assert.equal(normalizarIntervaloVip(12.6), 13);
});

test("valida o que vem da tela", () => {
  assert.equal(intervaloVipValido(0), true);
  assert.equal(intervaloVipValido(3600), true);
  assert.equal(intervaloVipValido(3601), false);
  assert.equal(intervaloVipValido(-1), false);
  assert.equal(intervaloVipValido(1.5), false);
  assert.equal(intervaloVipValido("20"), false);
});

test("quanto falta para o proximo envio", () => {
  const agora = 1_000_000;
  assert.equal(segundosQueFaltam(agora - 5_000, agora, 20), 15);
  assert.equal(segundosQueFaltam(agora - 20_000, agora, 20), 0);
  assert.equal(segundosQueFaltam(agora - 1_000, agora, 0), 0);
  assert.equal(segundosQueFaltam(0, agora, 20), 0);
});
