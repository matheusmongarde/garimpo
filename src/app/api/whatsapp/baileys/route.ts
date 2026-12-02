import { integracao } from "@/lib/config";
import { atualizarEntrega, receberMensagem } from "@/lib/conversa";
import { iguais } from "@/lib/cripto";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** O serviço servicos/whatsapp avisa cada mensagem (cabeçalho x-whatsapp-token). */
export async function POST(req: Request) {
  const v = await integracao("whatsapp", "baileys");
  const token = String(v?.token ?? process.env.WHATSAPP_TOKEN ?? "");
  if (!token || !iguais(req.headers.get("x-whatsapp-token") ?? "", token)) return Response.json({ ok: false }, { status: 401 });
  const corpo = (await req.json()) as { recibos?: { id: string; entrega: string }[] };
  if (Array.isArray(corpo?.recibos)) return Response.json({ ok: true, atualizadas: await atualizarEntrega(corpo.recibos) });
  const m = corpo as unknown as { id: string; jid: string; telefone: string | null; deMim: boolean; texto: string; em: string; nome?: string | null; audio?: { base64: string; mimetype?: string } | null };
  if (!m?.id || !m.jid || typeof m.texto !== "string") return Response.json({ ok: false }, { status: 400 });
  const r = await receberMensagem({ id: m.id, destino: m.jid, telefone: m.telefone, deMim: !!m.deMim, texto: m.texto, em: new Date(m.em), nome: m.nome ?? null, audio: m.audio?.base64 ? { base64: m.audio.base64, mime: m.audio.mimetype ?? "audio/ogg" } : null });
  return Response.json({ ok: true, resultado: r });
}
