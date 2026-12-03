import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { novosAceitos } from "./progresso";

type Lugar = { hexId: string; companyName: string; website?: string };

const lugar = (id: string, website?: string): Lugar => ({ hexId: `0x${id}:0x${id}`, companyName: `Lugar ${id}`, website });
const aceitoSempre = () => true;

describe("novosAceitos", () => {
  test("entrega só os aceitos, na ordem da lista, até completar o alvo", () => {
    const lista = [lugar("1"), lugar("2"), lugar("3"), lugar("4")];
    const entregues = new Set<string>();
    const semSite = (l: Lugar) => !l.website;

    const saida = novosAceitos(
      lista.map((l, i) => (i === 1 ? { ...l, website: "https://exemplo.com.br" } : l)),
      entregues,
      semSite,
      10,
    );

    assert.deepEqual(saida.map((l) => l.hexId), [lista[0].hexId, lista[2].hexId, lista[3].hexId]);
  });

  test("não repete lugar que já foi entregue", () => {
    const entregues = new Set<string>();
    const lista = [lugar("a"), lugar("b")];

    assert.equal(novosAceitos(lista, entregues, aceitoSempre, 10).length, 2);
    // O mesmo lote pode chegar de novo (ou o lugar voltar em outro lote).
    assert.equal(novosAceitos(lista, entregues, aceitoSempre, 10).length, 0);
    assert.equal(novosAceitos([...lista, lugar("c")], entregues, aceitoSempre, 10).length, 1);
  });

  test("para no que ainda falta para o alvo", () => {
    const entregues = new Set<string>();
    const lista = [lugar("1"), lugar("2"), lugar("3"), lugar("4"), lugar("5")];

    assert.equal(novosAceitos(lista, entregues, aceitoSempre, 2).length, 2);
    assert.equal(novosAceitos(lista, entregues, aceitoSempre, 2).length, 2);
    assert.equal(novosAceitos(lista, entregues, aceitoSempre, 0).length, 0);
    assert.equal(entregues.size, 4);
  });

  test("recusado não entra nem fica marcado (pode ser aceito depois)", () => {
    const entregues = new Set<string>();
    const lugarSemTelefone = lugar("1");

    assert.equal(novosAceitos([lugarSemTelefone], entregues, () => false, 5).length, 0);
    assert.equal(entregues.size, 0);
    assert.equal(novosAceitos([lugarSemTelefone], entregues, aceitoSempre, 5).length, 1);
  });

  test("parcial do timeout: o aceito já está em `found` antes do fim da rolagem", () => {
    // O que o collector faz a cada lote JSON que chega.
    const found: Omit<Lugar, "hexId">[] = [];
    const entregues = new Set<string>();
    const alvo = 5;
    const entregar = (lote: Lugar[]) => {
      for (const p of novosAceitos(lote, entregues, aceitoSempre, alvo - found.length)) {
        const { hexId: _hexId, ...lead } = p;
        found.push(lead);
      }
    };

    entregar([lugar("1"), lugar("2")]);
    // O tempo estoura aqui, no meio da rolagem: `index.ts` responde com uma cópia de `found`.
    assert.equal(found.length, 2);
    assert.deepEqual(found.map((l) => l.companyName), ["Lugar 1", "Lugar 2"]);

    // A busca segue depois da resposta: o parcial continua crescendo, sem duplicar.
    entregar([lugar("2"), lugar("3")]);
    assert.equal(found.length, 3);
    assert.equal(new Set(found.map((l) => l.companyName)).size, 3);
  });
});
