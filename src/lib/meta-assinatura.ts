import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Assinatura do webhook da Meta (WhatsApp Cloud API).
 * Sem App Secret não há como saber se a requisição veio da Meta — por isso
 * nada é aceito enquanto ele não estiver configurado.
 */

export const MENSAGEM_APP_SECRET_FALTANDO =
  "O webhook do WhatsApp (Meta) está ligado sem App Secret. Preencha o App secret em Conexões → WhatsApp → API oficial da Meta; sem ele a assinatura da Meta não pode ser conferida e as mensagens são recusadas.";

/** Confere o header X-Hub-Signature-256 contra o corpo bruto. Sem segredo, sempre falso. */
export function assinaturaMetaValida(corpo: string, cabecalho: string | null | undefined, appSecret: unknown): boolean {
  const segredo = typeof appSecret === "string" ? appSecret.trim() : "";
  if (!segredo) return false;
  const esperado = Buffer.from(`sha256=${createHmac("sha256", segredo).update(corpo).digest("hex")}`);
  const recebido = Buffer.from(cabecalho ?? "");
  return esperado.length === recebido.length && timingSafeEqual(esperado, recebido);
}
