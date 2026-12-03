/**
 * Entrega progressiva do que já foi aceito.
 *
 * O `/vizinhos` responde com `found` (o array que o `collector` vai enchendo):
 * quando o tempo estoura, `index.ts` devolve uma cópia desse array como parcial.
 * Por isso o aceito precisa entrar em `found` assim que é lido — e não só no fim
 * da rolagem, que é onde o caminho rápido do JSON antigo entregava tudo.
 *
 * Sem dependências (nem Playwright): o teste unitário roda sozinho.
 */

/** O que a entrega precisa saber de um lugar: o id estável do Maps (0x…:0x…). */
export type ComHexId = { hexId: string };

/**
 * Lugares de `sementes` que ainda não foram entregues e passam em `aceito`,
 * na ordem em que apareceram na lista, até completar `restam`.
 * Os entregues ficam marcados em `entregues` (o mesmo lugar pode vir em dois lotes).
 */
export function novosAceitos<T extends ComHexId>(
  sementes: Iterable<T>,
  entregues: Set<string>,
  aceito: (lugar: T) => boolean,
  restam: number,
): T[] {
  const saida: T[] = [];
  if (restam <= 0) return saida;
  for (const lugar of sementes) {
    if (saida.length >= restam) break;
    if (entregues.has(lugar.hexId) || !aceito(lugar)) continue;
    entregues.add(lugar.hexId);
    saida.push(lugar);
  }
  return saida;
}
