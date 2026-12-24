// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
const { enderecoDoIcone, iconeEmPng } = await import("../src/lib/icone-vitrine.ts");

const svg = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="red"/></svg>').toString("base64")}`;

test("icone da aba: sai em PNG quadrado, mesmo vindo de SVG", async () => {
  const meta = await sharp(await iconeEmPng(svg)).metadata();
  assert.deepEqual([meta.format, meta.width, meta.height], ["png", 180, 180]);
});

test("icone da aba: vazio ou lixo nao quebra a pagina", async () => {
  assert.equal(enderecoDoIcone(""), "");
  for (const v of ["", "abc", "data:text/html;base64,PGI+", "data:image/png;base64,AAAA"]) assert.equal(await iconeEmPng(v), null);
});

test("icone da aba: trocar a imagem troca o endereco", () => {
  assert.notEqual(enderecoDoIcone(svg), enderecoDoIcone(`${svg}x`));
});
