// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

// afiliado.ts importa "./rede-segura" sem extensao (como o Next faz): tenta o .ts
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(e, c, next) {
      try { return await next(e, c); } catch (err) {
        if (e.startsWith(".") && !/\\.[a-z]+$/.test(e)) return next(e + ".ts", c);
        throw err;
      }
    }`)
);

const {
  converterLinkAfiliado,
  detectarLoja,
  ehLojaOficial,
  erroConsultoriaNatura,
  extrairHashDedup,
  lerConsultoriaNatura,
  linkComTagDoUsuario,
  linkDeLojaOficial,
} = await import("../src/lib/afiliado.ts");

const marca = {
  amazon_tag: "",
  shopee_id: "",
  mercadolivre_tag: "",
  aliexpress_id: "",
  awin_id: "",
  natura_consultoria: "minhaconsultora",
};
const opcoes = { shopeeApiAtiva: false };
const PRODUTO =
  "https://www.minhaloja.natura.com/p/presente--essencial-masculino-3-produtos-e-necessaire/NATBRA-241302?position=1&listTitle=tab+showcase&consultoria=outraconsultora&marca=natura";

test("Natura: loja oficial reconhecida pelo dominio", () => {
  assert.equal(detectarLoja(PRODUTO), "natura");
  assert.equal(detectarLoja("https://www.natura.com.br/p/x/NATBRA-1"), "natura");
  assert.equal(ehLojaOficial("natura"), true);
  assert.equal(linkDeLojaOficial(PRODUTO), true);
  assert.equal(detectarLoja("https://natura.com.br.golpe.xyz/p/x/NATBRA-1"), "outra");
});

test("Natura: consultoria pelo nome ou por qualquer link da loja", () => {
  assert.equal(lerConsultoriaNatura("minhaconsultora"), "minhaconsultora");
  assert.equal(lerConsultoriaNatura(" MinhaConsultora "), "minhaconsultora");
  assert.equal(
    lerConsultoriaNatura("https://www.minhaloja.natura.com/meus-dados?consultoria=minhaconsultora&marca=natura"),
    "minhaconsultora"
  );
  assert.equal(lerConsultoriaNatura("https://www.minhaloja.natura.com/meus-dados"), "");
  assert.equal(lerConsultoriaNatura("sua_consultoria"), "");
  assert.equal(erroConsultoriaNatura("minhaconsultora"), null);
  assert.equal(erroConsultoriaNatura(""), null);
  assert.ok(erroConsultoriaNatura("https://www.minhaloja.natura.com/"));
});

test("Natura: link de outra consultora sai com a SUA consultoria e sem rastreio de vitrine", () => {
  const conv = converterLinkAfiliado(PRODUTO, marca);
  assert.equal(conv.loja, "natura");
  assert.equal(conv.convertido, true);
  assert.equal(
    conv.urlAfiliado,
    "https://www.minhaloja.natura.com/p/presente--essencial-masculino-3-produtos-e-necessaire/NATBRA-241302?consultoria=minhaconsultora&marca=natura"
  );
  assert.equal(linkComTagDoUsuario(conv.urlAfiliado, marca, opcoes), true);
  assert.equal(linkComTagDoUsuario(PRODUTO, marca, opcoes), false);
});

test("Natura: link do site natura.com.br vira o produto na loja da consultora", () => {
  const conv = converterLinkAfiliado("https://www.natura.com.br/p/perfume-kaiak/NATBRA-12345?utm_source=x", marca);
  assert.equal(conv.urlAfiliado, "https://www.minhaloja.natura.com/p/perfume-kaiak/NATBRA-12345?consultoria=minhaconsultora&marca=natura");
});

test("Natura: pagina que nao e produto ganha a consultoria", () => {
  const u = new URL(converterLinkAfiliado("https://www.minhaloja.natura.com/c/presentes?consultoria=outra", marca).urlAfiliado);
  assert.equal(u.pathname, "/c/presentes");
  assert.equal(u.searchParams.get("consultoria"), "minhaconsultora");
});

test("Natura: sem consultoria salva o link nao e convertido nem liberado", () => {
  const semNatura = { ...marca, natura_consultoria: "" };
  assert.equal(converterLinkAfiliado(PRODUTO, semNatura).convertido, false);
  assert.equal(linkComTagDoUsuario(PRODUTO, semNatura, opcoes), false);
});

test("Natura: repetida pelo codigo do produto, venha de onde vier", () => {
  assert.equal(extrairHashDedup(PRODUTO), "natura:NATBRA-241302");
  assert.equal(extrairHashDedup("https://www.natura.com.br/p/outro-nome/natbra-241302"), "natura:NATBRA-241302");
});

test("Avon: site e loja da consultora viram link da loja com marca=avon", () => {
  const site = "https://www.avon.com.br/p/kit-avon-care-macadamia/AVNBRA-217734?content_zone=x";
  const loja = "https://www.minhaloja.natura.com/p/kit/AVNBRA-217734?consultoria=outra&marca=avon";
  assert.equal(detectarLoja(site), "avon");
  assert.equal(detectarLoja(loja), "avon");
  assert.equal(detectarLoja("https://www.minhaloja.natura.com/consultoria/x?marca=avon"), "avon");
  assert.equal(detectarLoja(PRODUTO), "natura");
  assert.ok(ehLojaOficial("avon"));
  for (const u of [site, loja]) {
    const r = converterLinkAfiliado(u, marca);
    assert.equal(r.loja, "avon");
    assert.equal(r.convertido, true);
    assert.equal(
      r.urlAfiliado,
      "https://www.minhaloja.natura.com/p/" + (u === site ? "kit-avon-care-macadamia" : "kit") + "/AVNBRA-217734?consultoria=minhaconsultora&marca=avon"
    );
    assert.ok(linkComTagDoUsuario(r.urlAfiliado, marca, opcoes));
    assert.equal(extrairHashDedup(u, "t"), "avon:AVNBRA-217734");
  }
});
