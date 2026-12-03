import type { Locator, Page } from "playwright";
import type { MapsLead, MapsFilters } from "./types";

function clean(value?: string | null) { return value?.replace(/^[^:]+:\s*/, "").trim() || undefined; }
function number(text?: string) { if (!text) return undefined; const value = Number(text.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "")); return Number.isFinite(value) ? value : undefined; }
export function externalId(url: string) { return url.match(/!1s([^!/?]+)/)?.[1] || url.match(/place\/[^/]+\/data=.*!1s([^!]+)/)?.[1]; }

/** Lê um atributo/texto de um elemento opcional sem cair no timeout padrão quando ele não existe (ex.: lugar sem site). */
async function optional<T>(locator: Locator, read: (l: Locator) => Promise<T>) {
  return await locator.count() ? read(locator).catch(() => null) : null;
}

export async function extractVisibleBusinessData(page: Page, base: { segment: string; locality: string; region?: string | null; country: string; mapsUrl: string }): Promise<MapsLead | null> {
  const title = await page.locator("h1").first().textContent().catch(() => null);
  if (!title?.trim()) return null;
  // Uma ida só ao navegador para todos os aria-label (antes: até centenas de getAttribute, um por vez).
  const labels = await page.locator("button[aria-label], a[aria-label]").evaluateAll(nodes => nodes.map(n => n.getAttribute("aria-label") || "")).catch(() => [] as string[]);
  const labelled = (patterns: RegExp[]) => {
    for (const pattern of patterns) { const label = labels.find(l => pattern.test(l)); if (label) return clean(label); }
  };
  const address = labelled([/^Endereço:/i, /^Address:/i]);
  const phone = labelled([/^Telefone:/i, /^Phone:/i]);
  const siteLink = page.locator('a[data-item-id="authority"], a[aria-label^="Site:" i], a[aria-label^="Website:" i]').first();
  const website = await optional(siteLink, l => l.getAttribute("href")) || undefined;
  // O Maps não tem a tag <main>: o locator("main") esperava 4 s em todo lugar antes de cair no body. Vai direto ao body.
  const body = (await page.locator("body").innerText().catch(() => "")).slice(0, 12000);
  const ratingMatch = body.match(/(?:^|\n)([1-5][,.]\d)\s*(?:\n|\()/);
  const reviewsMatch = body.match(/([\d.]+)\s+(?:avaliações|reviews)/i);
  const category = await optional(page.locator('button[jsaction*="category"], [aria-label*="Categoria" i]').first(), l => l.textContent()) || undefined;
  const mapsUrl = page.url().includes("/maps/place/") ? page.url() : base.mapsUrl;
  return { companyName: title.trim(), segment: base.segment, locality: base.locality, region: base.region || undefined, country: base.country, phone, website, address, rating: number(ratingMatch?.[1]), reviewsCount: number(reviewsMatch?.[1]), externalSource: "google-maps-browser", externalId: externalId(mapsUrl), mapsUrl, category: category?.trim(), operational: !/Fechado permanentemente|Permanently closed/i.test(body) };
}

export function matchesFilters(lead: MapsLead, filters: MapsFilters) {
  return (!filters.hasPhone || Boolean(lead.phone)) && (filters.website === "any" || (filters.website === "yes") === Boolean(lead.website)) && (lead.rating || 0) >= filters.minRating && (lead.reviewsCount || 0) >= filters.minReviews && (!filters.operational || lead.operational !== false);
}
