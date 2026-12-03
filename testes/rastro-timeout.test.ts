import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { RASTRO_FOLGA_CLIENTE_SEGUNDOS, RASTRO_TIMEOUT_PADRAO_SEGUNDOS, timeoutRastroMs } from "../src/lib/rastro-timeout.ts";

describe("timeoutRastroMs", () => {
  test("sem configuração, mantém os 210 s de antes (180 s do serviço + folga)", () => {
    assert.equal(timeoutRastroMs({}), (RASTRO_TIMEOUT_PADRAO_SEGUNDOS + RASTRO_FOLGA_CLIENTE_SEGUNDOS) * 1000);
    assert.equal(timeoutRastroMs({}), 210_000);
  });

  test("acompanha o RASTRO_TIMEOUT_SEGUNDOS do serviço", () => {
    assert.equal(timeoutRastroMs({ RASTRO_TIMEOUT_SEGUNDOS: "240" }), 270_000);
    assert.equal(timeoutRastroMs({ RASTRO_TIMEOUT_SEGUNDOS: "60" }), 90_000);
  });

  test("valor inválido cai no padrão em vez de criar um timeout sem sentido", () => {
    assert.equal(timeoutRastroMs({ RASTRO_TIMEOUT_SEGUNDOS: "abc" }), 210_000);
    assert.equal(timeoutRastroMs({ RASTRO_TIMEOUT_SEGUNDOS: "0" }), 210_000);
    assert.equal(timeoutRastroMs({ RASTRO_TIMEOUT_SEGUNDOS: "-10" }), 210_000);
  });
});
