// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { avisoLimiteDiario, avisoRede } from "../src/lib/travas-estado.ts";

test("limite do dia: so avisa quando atingiu", () => {
  assert.equal(avisoLimiteDiario(49, 50, "08:00"), null);
  const a = avisoLimiteDiario(50, 50, "08:00");
  assert.equal(a.id, "limite_dia");
  assert.match(a.titulo, /50 de 50/);
  assert.match(a.detalhe, /amanhã às 08:00/);
  assert.match(a.detalhe, /Travas de segurança/);
  assert.ok(avisoLimiteDiario(53, 50, "09:30").titulo.includes("53 de 50"));
});

test("rede: 0 = sem limite, so avisa quando atingiu", () => {
  assert.equal(avisoRede("buffer:x", "Instagram", 99, 0), null);
  assert.equal(avisoRede("buffer:x", "Instagram", 14, 15), null);
  const a = avisoRede("buffer:x", "Instagram (story)", 15, 15);
  assert.equal(a.id, "rede_limite:buffer:x");
  assert.match(a.titulo, /Instagram \(story\): limite de 15 posts por dia/);
  assert.match(a.detalhe, /Posts por dia/);
  assert.match(avisoRede("j", "", 1, 1).titulo, /^Rede:/);
});
