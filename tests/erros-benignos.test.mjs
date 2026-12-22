// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { ehConexaoInterrompida, filtrarConexaoInterrompida } from "../src/lib/erros-benignos.ts";

const abortado = () => Object.assign(new Error("aborted"), { code: "ECONNRESET" });

test("reconhece so o 'aborted' com ECONNRESET", () => {
  assert.equal(ehConexaoInterrompida(abortado()), true);
  assert.equal(ehConexaoInterrompida(Object.assign(new Error("read ECONNRESET"), { code: "ECONNRESET" })), false);
  assert.equal(ehConexaoInterrompida(new Error("aborted")), false);
  assert.equal(ehConexaoInterrompida(null), false);
});

test("filtro: aborted vira aviso, outro erro segue para o ouvinte original", () => {
  const alvo = new EventEmitter();
  const recebidos = [];
  alvo.on("uncaughtException", (e) => recebidos.push(e));
  const avisos = [];
  assert.equal(filtrarConexaoInterrompida(alvo, (m) => avisos.push(m)), 1);
  // Chamar de novo nao embrulha duas vezes
  assert.equal(filtrarConexaoInterrompida(alvo, (m) => avisos.push(m)), 0);
  assert.equal(alvo.listenerCount("uncaughtException"), 1);

  alvo.emit("uncaughtException", abortado());
  assert.equal(recebidos.length, 0);
  assert.equal(avisos.length, 1);

  const outro = new Error("de verdade");
  alvo.emit("uncaughtException", outro);
  assert.deepEqual(recebidos, [outro]);
});

test("filtro: sem ouvinte nao instala nenhum (o Node continua encerrando em erro real)", () => {
  const alvo = new EventEmitter();
  assert.equal(filtrarConexaoInterrompida(alvo), 0);
  assert.equal(alvo.listenerCount("uncaughtException"), 0);
});
