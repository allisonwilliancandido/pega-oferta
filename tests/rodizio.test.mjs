// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { ordemDoRodizio } from "../src/lib/rodizio.ts";

test("quem espera ha mais tempo vai primeiro; quem nunca enviou, antes de todos", () => {
  const grupos = [
    { nome: "geral", ultimo_envio: "2026-12-25T12:30:00.000Z" },
    { nome: "moda", ultimo_envio: "2026-12-25T10:00:00.000Z" },
    { nome: "novo", ultimo_envio: "" },
  ];
  assert.deepEqual(ordemDoRodizio(grupos).map((g) => g.nome), ["novo", "moda", "geral"]);
  assert.equal(grupos[0].nome, "geral"); // nao mexe na lista original
});

test("empate mantem a ordem da lista", () => {
  const grupos = ["a", "b", "c"].map((nome) => ({ nome, ultimo_envio: "" }));
  assert.deepEqual(ordemDoRodizio(grupos).map((g) => g.nome), ["a", "b", "c"]);
});

test("com uma vaga a cada 15 min, todos os grupos enviam", () => {
  const grupos = Array.from({ length: 11 }, (_, i) => ({ nome: `g${i}`, ultimo_envio: "", enviados: 0 }));
  const inicio = Date.parse("2026-12-25T11:00:00.000Z");
  for (let vaga = 0; vaga < 60; vaga++) {
    const agora = inicio + vaga * 15 * 60_000;
    const vez = ordemDoRodizio(grupos).find((g) => agora - (Date.parse(g.ultimo_envio) || 0) >= 15 * 60_000);
    vez.enviados++;
    vez.ultimo_envio = new Date(agora).toISOString();
  }
  for (const g of grupos) assert.ok(g.enviados >= 5, `${g.nome} enviou so ${g.enviados}`);
});
