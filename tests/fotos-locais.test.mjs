// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

process.env.PEGA_DADOS_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "pega-fotos-"));
process.env.NEXT_PUBLIC_APP_URL = "https://painel.exemplo.com.br";
const { salvarFotoRecebida, lerFotoPorNome, fotoParaWhatsapp, larguraDaImagem, larguraDaFotoLocal } = await import("../src/lib/fotos-locais.ts");

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 7)]);

test("foto do grupo: guarda JPEG e devolve link publico do painel", () => {
  const link = salvarFotoRecebida(JPEG.toString("base64"));
  assert.match(link, /^https:\/\/painel\.exemplo\.com\.br\/api\/fotos\/[a-f0-9]{32}\.jpg$/);
  const nome = link.split("/").pop();
  const foto = lerFotoPorNome(nome);
  assert.equal(foto.tipo, "image/jpeg");
  assert.ok(foto.buf.equals(JPEG));
  // Mesma foto, mesmo arquivo
  assert.equal(salvarFotoRecebida(`data:image/jpeg;base64,${JPEG.toString("base64")}`), link);
});

test("foto do grupo: recusa o que nao e imagem", () => {
  assert.equal(salvarFotoRecebida(Buffer.from("<html>oi</html>").toString("base64")), "");
  assert.equal(salvarFotoRecebida(""), "");
});

test("foto do grupo: nome fora do padrao nao le arquivo", () => {
  for (const nome of ["../segredo-interno", "a.jpg", `${"a".repeat(32)}.svg`, `${"a".repeat(32)}.jpg/../x`]) {
    assert.equal(lerFotoPorNome(nome), null);
  }
});

test("foto para o WhatsApp: guardada vai em base64, de loja vai pelo link", () => {
  const link = salvarFotoRecebida(JPEG.toString("base64"));
  assert.deepEqual(fotoParaWhatsapp(link), { imagem_base64: JPEG.toString("base64") });
  const loja = "https://http2.mlstatic.com/D_NQ_NP_foto.jpg";
  assert.deepEqual(fotoParaWhatsapp(loja), { imagem_url: loja });
  assert.deepEqual(fotoParaWhatsapp(""), {});
});

test("largura da foto: lida do cabecalho, para a vitrine nao ampliar miniatura", () => {
  // JPEG: APP0 de 16 bytes e depois o SOF0 com altura 300 e largura 640
  const jpeg = Buffer.concat([
    Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]),
    Buffer.alloc(14),
    Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, 0x01, 0x2c, 0x02, 0x80, 0x03]),
    Buffer.alloc(16),
  ]);
  const png = Buffer.alloc(32);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png);
  png.writeUInt32BE(1200, 16);
  assert.equal(larguraDaImagem(jpeg), 640);
  assert.equal(larguraDaImagem(png), 1200);
  assert.equal(larguraDaImagem(JPEG), 0);
  assert.equal(larguraDaImagem(Buffer.from("nada")), 0);

  assert.equal(larguraDaFotoLocal(salvarFotoRecebida(jpeg.toString("base64"))), 640);
  assert.equal(larguraDaFotoLocal(`https://painel.exemplo.com.br/api/fotos/${"a".repeat(32)}.jpg`), 0);
  assert.equal(larguraDaFotoLocal("https://loja.exemplo.com/foto.jpg"), null);
  assert.equal(larguraDaFotoLocal(""), null);
});
