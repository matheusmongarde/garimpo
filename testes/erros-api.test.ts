import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { z } from "zod";

import { ErroApi, MENSAGEM_ERRO_INTERNO, respostaDeErro } from "../src/lib/erros-api.ts";

/** Erro real do Prisma (query inválida): traz caminho absoluto, trecho do código e o schema. */
const erroPrisma = new Error(
  "\nInvalid `db.negocio.findMany()` invocation in\n/home/app/repro.mjs:6:20\n\n  6   await db.negocio.findMany({\n        where: { campoInexistente: true }\n      })\n\nUnknown argument `campoInexistente`. Available options are marked with ?.",
);

describe("respostaDeErro", () => {
  test("erro inesperado vira 500 genérico e não vaza o texto cru", () => {
    const r = respostaDeErro(erroPrisma);
    const json = JSON.stringify(r.corpo);

    assert.equal(r.status, 500);
    assert.equal(r.corpo.erro, "erro_interno");
    assert.equal(r.corpo.mensagem, MENSAGEM_ERRO_INTERNO);
    assert.equal(json.includes("campoInexistente"), false);
    assert.equal(json.includes("/home/app"), false);
    assert.equal(json.includes("findMany"), false);
  });

  test("o log recebe o erro original (quem chama decide logar; o corpo é limpo)", () => {
    const r = respostaDeErro(erroPrisma);
    assert.equal(r.status, 500);
    assert.equal(r.status >= 500, true); // api.ts usa isso para logar o erro cru
    assert.equal(erroPrisma.message.includes("campoInexistente"), true);
  });

  test("erro previsto (ErroApi) mantém status, código e mensagem", () => {
    const r = respostaDeErro(new ErroApi(404, "nao_encontrado", "Negócio não existe.", { id: "x" }));
    assert.deepEqual(r, { status: 404, corpo: { ok: false, erro: "nao_encontrado", mensagem: "Negócio não existe.", id: "x" } });
  });

  test("ZodError vira 400 com o campo e a mensagem", () => {
    const parsed = z.object({ nome: z.string() }).safeParse({ nome: 1 });
    assert.equal(parsed.success, false);

    const r = respostaDeErro(parsed.error);
    const problemas = r.corpo.problemas as { campo: string; mensagem: string }[];

    assert.equal(r.status, 400);
    assert.equal(r.corpo.erro, "parametros_invalidos");
    assert.equal(problemas.length, 1);
    assert.equal(problemas[0].campo, "nome");
    assert.ok(problemas[0].mensagem.length > 0);
  });

  test("valor que nem é Error também cai na mensagem genérica", () => {
    assert.deepEqual(respostaDeErro("falha qualquer"), {
      status: 500,
      corpo: { ok: false, erro: "erro_interno", mensagem: MENSAGEM_ERRO_INTERNO },
    });
  });
});
