/**
 * Freio de janela fixa, em memória: no máximo `limite` por `chave` a cada `janelaMs`.
 *
 * Serve para o que é público e não tem login (o rastreamento das prévias, que
 * aceita POST de qualquer origem). Diferente de um contador que só cresce, a
 * memória é podada: quem troca de chave a cada requisição não faz o mapa
 * crescer sem fim. O relógio entra por parâmetro para o teste não dormir.
 */

export type Freio = {
  /** Consome uma ficha da chave. `agora` em ms (padrão: Date.now()). */
  permite(chave: string, agora?: number): boolean;
  /** Quantas chaves estão na memória agora (para conferir a poda). */
  tamanho(): number;
};

export function criarFreio({ limite, janelaMs }: { limite: number; janelaMs: number }): Freio {
  if (limite < 1 || janelaMs < 1) throw new Error("Freio precisa de limite e janela maiores que zero.");
  const janelas = new Map<string, { n: number; ate: number }>();
  let proximaLimpeza = 0;

  return {
    permite(chave, agora = Date.now()) {
      // Poda só de vez em quando: varrer o mapa em toda requisição sairia caro.
      if (agora >= proximaLimpeza) {
        for (const [k, v] of janelas) if (v.ate <= agora) janelas.delete(k);
        proximaLimpeza = agora + janelaMs;
      }
      const atual = janelas.get(chave);
      if (!atual || atual.ate <= agora) {
        janelas.set(chave, { n: 1, ate: agora + janelaMs });
        return true;
      }
      if (atual.n >= limite) return false;
      atual.n += 1;
      return true;
    },
    tamanho: () => janelas.size,
  };
}
