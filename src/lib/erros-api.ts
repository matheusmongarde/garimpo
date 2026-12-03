import { z } from "zod";

/**
 * Tradução de erros da API para resposta HTTP.
 * Fica fora de `api.ts` (que é `server-only`) para poder ser testado direto.
 */

/** Mensagem única para o cliente em erro inesperado: o detalhe fica só no log do servidor. */
export const MENSAGEM_ERRO_INTERNO = "Erro interno. Tente de novo em instantes.";

export type RespostaErro = { status: number; corpo: Record<string, unknown> };

/** Erro previsto, com mensagem pensada para quem chamou a API. */
export class ErroApi extends Error {
  readonly status: number;
  readonly codigo: string;
  readonly extra: Record<string, unknown>;

  constructor(status: number, codigo: string, mensagem: string, extra: Record<string, unknown> = {}) {
    super(mensagem);
    this.name = "ErroApi";
    this.status = status;
    this.codigo = codigo;
    this.extra = extra;
  }
}

/**
 * Converte o erro em resposta. Só ErroApi e ZodError mostram a mensagem
 * original; qualquer outra coisa (Prisma, rede, bug) vira a mensagem genérica,
 * porque o texto cru costuma trazer caminho de arquivo, SQL e detalhe interno.
 */
export function respostaDeErro(e: unknown): RespostaErro {
  if (e instanceof ErroApi) return { status: e.status, corpo: { ok: false, erro: e.codigo, mensagem: e.message, ...e.extra } };
  if (e instanceof z.ZodError)
    return {
      status: 400,
      corpo: {
        ok: false,
        erro: "parametros_invalidos",
        mensagem: "Parâmetros inválidos.",
        problemas: e.issues.map((i) => ({ campo: i.path.join("."), mensagem: i.message })),
      },
    };
  return { status: 500, corpo: { ok: false, erro: "erro_interno", mensagem: MENSAGEM_ERRO_INTERNO } };
}
