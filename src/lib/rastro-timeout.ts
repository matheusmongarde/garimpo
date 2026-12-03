/**
 * Prazo do cliente ao chamar o Rastro.
 * O serviço (servicos/rastro) para em RASTRO_TIMEOUT_SEGUNDOS; o cliente espera
 * esse tempo mais uma folga para receber a resposta parcial que o serviço manda
 * ao estourar. Antes era 210 s fixo, o que ignorava a configuração do serviço.
 */

export const RASTRO_TIMEOUT_PADRAO_SEGUNDOS = 180;
export const RASTRO_FOLGA_CLIENTE_SEGUNDOS = 30;

export function timeoutRastroMs(env: Record<string, string | undefined> = process.env): number {
  const lido = Number(env.RASTRO_TIMEOUT_SEGUNDOS);
  const servidor = Number.isFinite(lido) && lido > 0 ? lido : RASTRO_TIMEOUT_PADRAO_SEGUNDOS;
  return (servidor + RASTRO_FOLGA_CLIENTE_SEGUNDOS) * 1000;
}
