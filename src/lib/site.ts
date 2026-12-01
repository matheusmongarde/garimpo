/**
 * Classifica o link cadastrado no Google Maps:
 * - "nenhum": sem site
 * - "social": rede social, WhatsApp, agregador de links (Linktree, bio) ou encurtador — não é site próprio
 * - "proprio": site com domínio próprio
 */

export type InfoSite =
  | { tipo: "nenhum"; href: null; exibicao: null; rotulo: "sem site" }
  | { tipo: "social"; href: string; exibicao: string; rotulo: string }
  | { tipo: "proprio"; href: string; exibicao: string; rotulo: string };

const DOMINIOS_NAO_SITE: [RegExp, string][] = [
  [/^(?:www\.|m\.)?instagram\.com$/i, "Instagram"],
  [/^(?:api\.|chat\.|web\.|www\.)?(?:whatsapp\.com|wa\.me|wa\.link)$/i, "WhatsApp"],
  [/^(?:www\.|m\.|pt-br\.)?(?:facebook\.com|fb\.com|fb\.me)$/i, "Facebook"],
  [/^(?:www\.)?(?:linktr\.ee|linktree\.com)$/i, "Linktree"],
  [/^(?:www\.)?(?:bio\.link|bio\.site|beacons\.ai|lnk\.bio|campsite\.bio|allmylinks\.com|taplink\.cc|heylink\.me|msha\.ke|milkshake\.app|flow\.page|solo\.to|carrd\.co)$/i, "Link bio"],
  [/^(?:www\.)?(?:bit\.ly|tinyurl\.com|cutt\.ly|shorturl\.at|is\.gd|t\.co|rb\.gy)$/i, "Link curto"],
  [/^(?:www\.|m\.)?tiktok\.com$/i, "TikTok"],
  [/^(?:www\.|m\.)?(?:youtube\.com|youtu\.be)$/i, "YouTube"],
  [/^(?:www\.)?(?:linkedin\.com|x\.com|twitter\.com)$/i, "Rede social"],
  [/^(?:www\.)?(?:ifood\.com\.br|anota\.ai|cardapioweb\.com|goomer\.app|menudino\.com|olaclick\.com)$/i, "Cardápio"],
  [/^(?:www\.)?(?:booksy\.com|trinks\.com|topagenda\.online|agendapro\.com|avec\.app|salao99\.com\.br)$/i, "Agenda"],
  [/^(?:sites\.google\.com|canva\.site)$/i, "Página gratuita"],
];

function normalizarUrl(raw: string | null | undefined): URL | null {
  const s = (raw ?? "").trim();
  if (!s) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (!u.hostname.includes(".")) return null;
    return u;
  } catch {
    return null;
  }
}

function formatarExibicao(u: URL): string {
  const host = u.hostname.replace(/^www\./i, "");
  const path = u.pathname.replace(/\/+$/, "");
  const completo = path && path !== "/" ? `${host}${path}` : host;
  return completo.length > 36 ? `${completo.slice(0, 35)}…` : completo;
}

export function classificarSite(raw: string | null | undefined): InfoSite {
  const u = normalizarUrl(raw);
  if (!u) return { tipo: "nenhum", href: null, exibicao: null, rotulo: "sem site" };

  const exibicao = formatarExibicao(u);
  const host = u.hostname.toLowerCase();

  for (const [re, nome] of DOMINIOS_NAO_SITE) {
    if (re.test(host) || (host.endsWith(".canva.site") && nome === "Página gratuita") || (host.endsWith(".carrd.co") && nome === "Link bio")) {
      return { tipo: "social", href: u.toString(), exibicao, rotulo: `só ${nome}` };
    }
  }

  return { tipo: "proprio", href: u.toString(), exibicao, rotulo: exibicao };
}

/** Verdadeiro apenas quando o negócio possui um site com domínio próprio (exclui Instagram, WhatsApp, Linktree, etc.). */
export function temSiteProprio(raw: string | null | undefined): boolean {
  return classificarSite(raw).tipo === "proprio";
}
