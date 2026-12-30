// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
const { ofertasDaVitrine } = await import("../src/lib/ofertas-vitrine.ts");

const AGORA = Date.parse("2026-12-30T12:00:00Z");
const haHoras = (h) => new Date(AGORA - h * 3_600_000).toISOString();

function banco(ofertas) {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE ofertas (id TEXT, loja TEXT, status TEXT, exemplo INTEGER, criado_em TEXT, enviada_em TEXT)");
  const ins = db.prepare("INSERT INTO ofertas VALUES (?, ?, ?, 0, ?, ?)");
  ofertas.forEach(([loja, horas, status = "enviada"], i) => ins.run(`o${i}`, loja, status, haHoras(horas), haHoras(horas)));
  return db;
}
const amazon = Array.from({ length: 100 }, (_, i) => ["amazon", i / 10]);
const contar = (l, loja) => l.filter((o) => o.loja === loja).length;

test("vitrine: loja que publica pouco continua na pagina", () => {
  const lista = ofertasDaVitrine(banco([...amazon, ["natura", 100], ["natura", 120]]), AGORA);
  assert.equal(contar(lista, "amazon"), 60);
  assert.equal(contar(lista, "natura"), 2);
  assert.ok(lista.filter((o) => o.loja === "natura").every((o) => !o.recente));
  assert.ok(lista.filter((o) => o.loja === "amazon").every((o) => o.recente));
});

test("vitrine: lugar garantido tem limite por loja e nao traz oferta velha nem sem envio", () => {
  const natura = Array.from({ length: 20 }, () => ["natura", 50]);
  const lista = ofertasDaVitrine(banco([...amazon, ...natura, ["shopee", 24 * 8], ["avon", 1, "nova"]]), AGORA);
  assert.equal(contar(lista, "natura"), 12);
  assert.equal(contar(lista, "shopee"), 0);
  assert.equal(contar(lista, "avon"), 0);
});

test("vitrine: da mais nova para a mais velha", () => {
  const lista = ofertasDaVitrine(banco([["natura", 30], ["amazon", 1], ["shopee", 5]]), AGORA);
  assert.deepEqual(lista.map((o) => o.loja), ["amazon", "shopee", "natura"]);
});
