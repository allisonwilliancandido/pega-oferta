// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { telefoneDoContato } from "../src/lib/telefone-contato.ts";

test("telefone comum vira so digitos", () => {
  assert.equal(telefoneDoContato("5543991234567"), "5543991234567");
  assert.equal(telefoneDoContato("+55 (43) 99123-4567"), "5543991234567");
  assert.equal(telefoneDoContato(""), "");
});

test("LID continua JID, sem o sufixo de aparelho", () => {
  assert.equal(telefoneDoContato("115012345678901@lid"), "115012345678901@lid");
  assert.equal(telefoneDoContato("115012345678901:12@lid"), "115012345678901@lid");
  assert.equal(telefoneDoContato("@lid"), "");
});
