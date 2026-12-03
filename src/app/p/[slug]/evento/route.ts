import { criarFreio } from "@/lib/limite";
import { guardarEvento } from "@/lib/rastreamento";

export const dynamic = "force-dynamic";

// A prévia roda isolada (origem "null") ou no Cloudflare Pages: qualquer origem pode mandar.
const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type", "cache-control": "no-store" };

/**
 * Freio de memória: o mesmo teto do banco (600 eventos por minuto por prévia),
 * para a enxurrada não chegar nem a fazer a contagem no banco; e um teto por
 * endereço, para um mesmo cliente não encher várias prévias de uma vez.
 * O teto que vale de verdade está em guardarEvento (no banco): segura mesmo
 * com várias instâncias no ar ou depois de um restart.
 */
const porPrevia = criarFreio({ limite: 600, janelaMs: 60_000 });
const porOrigem = criarFreio({ limite: 300, janelaMs: 60_000 });

const origemDe = (req: Request) => (req.headers.get("x-forwarded-for") ?? req.headers.get("x-real-ip") ?? "").split(",")[0].trim() || "sem-ip";

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

/** Evento de rastreamento vindo da prévia (abriu, clique, rolagem, saída). */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!porPrevia.permite(`p:${slug}`) || !porOrigem.permite(`o:${origemDe(req)}`)) {
    return new Response(null, { status: 429, headers: { ...CORS, "retry-after": "60" } });
  }
  const texto = await req.text().catch(() => "");
  if (texto.length > 4000) return new Response(null, { status: 413, headers: CORS });
  let corpo: unknown = null;
  try {
    corpo = JSON.parse(texto);
  } catch {
    return new Response(null, { status: 400, headers: CORS });
  }
  const ok = await guardarEvento(slug, corpo).catch(() => false);
  return new Response(null, { status: ok ? 204 : 202, headers: CORS });
}
