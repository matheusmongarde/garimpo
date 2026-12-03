import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { camposObrigatoriosFaltando, provedor } from "../src/lib/catalogo.ts";

const meta = provedor("whatsapp", "meta")!;
const rotulos = (campos: { rotulo: string }[]) => campos.map((c) => c.rotulo);

describe("camposObrigatoriosFaltando", () => {
  test("App Secret da Meta é obrigatório para ligar o provedor", () => {
    const faltando = camposObrigatoriosFaltando(meta, {
      phoneNumberId: "123",
      token: "EAAG",
      verifyToken: "segredo",
      appSecret: "",
    });
    assert.deepEqual(rotulos(faltando), ["App secret"]);
  });

  test("passa quando o App Secret vem preenchido", () => {
    const faltando = camposObrigatoriosFaltando(meta, {
      phoneNumberId: "123",
      token: "EAAG",
      verifyToken: "segredo",
      appSecret: "abc123",
    });
    assert.deepEqual(faltando, []);
  });

  test("secreto vazio mantém o que já estava salvo", () => {
    const faltando = camposObrigatoriosFaltando(
      meta,
      { phoneNumberId: "123", token: "EAAG", verifyToken: "segredo", appSecret: "" },
      { appSecret: "abc123" },
    );
    assert.deepEqual(faltando, []);
  });

  test("os campos comuns continuam obrigatórios (e secreto comum segue opcional na prática)", () => {
    const faltando = camposObrigatoriosFaltando(meta, { appSecret: "abc123" });
    assert.deepEqual(rotulos(faltando), ["Phone number ID", "Verify token do webhook"]);
  });
});
