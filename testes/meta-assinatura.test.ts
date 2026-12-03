import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, test } from "node:test";

import { assinaturaMetaValida } from "../src/lib/meta-assinatura.ts";

const SEGREDO = "segredo-de-teste-da-meta";
const corpo = JSON.stringify({ object: "whatsapp_business_account", entry: [] });

const assinar = (texto: string, segredo = SEGREDO) => `sha256=${createHmac("sha256", segredo).update(texto).digest("hex")}`;

describe("assinaturaMetaValida", () => {
  test("aceita a assinatura que a Meta manda", () => {
    assert.equal(assinaturaMetaValida(corpo, assinar(corpo), SEGREDO), true);
  });

  test("recusa corpo alterado", () => {
    assert.equal(assinaturaMetaValida(`${corpo} `, assinar(corpo), SEGREDO), false);
  });

  test("recusa assinatura feita com outro segredo", () => {
    assert.equal(assinaturaMetaValida(corpo, assinar(corpo, "outro-segredo"), SEGREDO), false);
  });

  test("recusa header ausente, vazio ou fora do formato", () => {
    assert.equal(assinaturaMetaValida(corpo, null, SEGREDO), false);
    assert.equal(assinaturaMetaValida(corpo, "", SEGREDO), false);
    assert.equal(assinaturaMetaValida(corpo, "sha1=abc", SEGREDO), false);
    assert.equal(assinaturaMetaValida(corpo, assinar(corpo).slice(0, -2), SEGREDO), false);
  });

  test("sem App Secret nada é aceito (antes o webhook pulava a verificação)", () => {
    assert.equal(assinaturaMetaValida(corpo, assinar(corpo, ""), ""), false);
    assert.equal(assinaturaMetaValida(corpo, assinar(corpo), undefined), false);
    assert.equal(assinaturaMetaValida(corpo, null, "   "), false);
  });
});
