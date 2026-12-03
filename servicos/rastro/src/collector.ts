/**
 * Coletor próprio do Rastro: abre direto https://www.google.com/maps/search/<busca> (sem digitar na caixa de busca)
 * e usa os selectors.ts e o parser.ts de src/maps/.
 */
import type { Page } from "playwright";
import { mapsBrowser } from "./maps/browser-manager";
import { externalId, extractVisibleBusinessData } from "./maps/parser";
import { acceptNormalConsent, actionRequiredReason, findResultsFeed, getResultCards } from "./maps/selectors";
import { MapsActionRequired, type MapsLead } from "./maps/types";

export type CollectInput = {
  sessionId: string; termo: string; cidade: string; target: number; isCancelled: () => boolean;
  /** placeIds ou links do Maps que não precisam ser abertos (ex.: já estão na esteira). */
  excluir?: Set<string>;
  /** Só lugares sem site: decide pelo cartão da lista, antes de abrir cada um. */
  semSite?: boolean;
  /** Recebe cada lugar assim que ele é lido: se a busca estourar o tempo, quem chamou ainda tem o parcial. */
  found?: MapsLead[];
};

const NOT_FOUND = /O Google Maps não encontrou|não encontrou resultados|Google Maps can't find|No results found/i;
const END_OF_LIST = /Você chegou ao fim da lista|You've reached the end of the list/i;

const pause = (page: Page, min: number, max: number) => page.waitForTimeout(min + Math.random() * (max - min));

async function checkBlocked(page: Page) {
  const reason = await actionRequiredReason(page);
  if (reason) throw new MapsActionRequired(reason);
}

/** Espera o Maps decidir: página de um lugar, lista de resultados ou "nada encontrado". */
async function waitForOutcome(page: Page, timeout = 25_000): Promise<"place" | "list" | "empty"> {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (page.url().includes("/maps/place/") && await page.locator("h1").first().isVisible().catch(() => false)) return "place";
    const feed = await findResultsFeed(page);
    if (feed && await getResultCards(page, feed).count()) return "list";
    const text = await page.locator("body").innerText({ timeout: 2_000 }).catch(() => "");
    if (NOT_FOUND.test(text)) return "empty";
    await page.waitForTimeout(500);
  }
  return "empty";
}

async function readPlace(page: Page, input: CollectInput, mapsUrl: string) {
  await page.locator("h1").first().waitFor({ state: "visible", timeout: 15_000 }).catch(() => undefined);
  return extractVisibleBusinessData(page, { segment: input.termo, locality: input.cidade, country: "BR", mapsUrl });
}

/** Link da lista e o que o cartão diz do site: true/false, ou null quando o cartão não mostra os botões de ação. */
type ListLink = { url: string; hasSite: boolean | null };

/**
 * Junta links de lugares da lista, rolando o painel até `enough` dizer que basta ou a lista acabar.
 * `accept` decide pelo cartão da lista, sem abrir o lugar (abrir custa alguns segundos cada).
 */
async function collectLinks(page: Page, input: CollectInput, accept: (l: ListLink) => boolean, enough: (links: ListLink[]) => boolean) {
  const seen = new Set<string>(); const links: ListLink[] = []; let stagnant = 0;
  while (!enough(links) && !input.isCancelled()) {
    const feed = await findResultsFeed(page);
    const cards = await getResultCards(page, feed).evaluateAll(nodes => nodes.map(n => {
      // O cartão é o filho direto do feed. Em alguns segmentos ele mostra os botões "Website"/"Rotas"; em outros
      // (ex.: barbearias) não mostra nenhum, e aí não dá para saber do site sem abrir.
      let card: Element = n;
      while (card.parentElement && card.parentElement.getAttribute("role") !== "feed") card = card.parentElement;
      const site = card.querySelector('a[data-value="Website"], a[data-value="Site"], a[aria-label^="Acessar o site" i], a[aria-label^="Visit" i][aria-label*="website" i]');
      const actions = card.querySelector("a[data-value], button[data-value]");
      return { href: (n as HTMLAnchorElement).href, hasSite: site ? true : actions ? false : null };
    }));
    const before = seen.size;
    for (const { href, hasSite } of cards) {
      if (!href.includes("/maps/place/")) continue;
      const link = { url: href.split("&")[0], hasSite };
      if (seen.has(link.url)) continue;
      seen.add(link.url);
      if (accept(link)) links.push(link);
    }
    if (enough(links) || !feed) break;
    const tail = (await feed.innerText().catch(() => "")).slice(-3_000);
    if (END_OF_LIST.test(tail)) break;
    stagnant = seen.size === before ? stagnant + 1 : 0;
    if (stagnant >= 3) break;
    await feed.evaluate(el => el.scrollBy(0, Math.max(500, el.clientHeight * 0.85)));
    await pause(page, 700, 1_400);
  }
  return { links, seen: seen.size };
}

export async function collectPlaces(input: CollectInput): Promise<MapsLead[]> {
  const started = Date.now();
  const log = (step: string) => console.log(`[rastro] ${((Date.now() - started) / 1000).toFixed(1)}s ${step}`);
  const page = await mapsBrowser.page(input.sessionId); let retain = false;
  // O parser do Reach faz getAttribute/textContent em elementos opcionais (site, categoria); sem eles, o Playwright
  // espera o timeout padrão de 30 s em cada um. Nesta aba do Rastro, o padrão cai para 4 s (navegações têm o seu próprio).
  page.setDefaultTimeout(4_000);
  log("navegador pronto");
  try {
    const query = `${input.termo} em ${input.cidade}`;
    await page.goto(`https://www.google.com/maps/search/${encodeURIComponent(query)}?hl=pt-BR`, { waitUntil: "domcontentloaded", timeout: 30_000 });
    await acceptNormalConsent(page);
    await checkBlocked(page);
    log(`busca aberta: ${page.url().slice(0, 120)}`);

    const outcome = await waitForOutcome(page);
    await checkBlocked(page);
    log(`resultado: ${outcome}`);
    if (outcome === "empty" || input.isCancelled()) return [];
    const leads = input.found ?? [];
    if (outcome === "place") {
      const lead = await readPlace(page, input, page.url());
      if (lead) leads.push(lead);
      return leads;
    }

    const excluir = input.excluir ?? new Set<string>();
    const wanted = input.target + 2;
    // Não abre os excluídos nem, com semSite, quem já mostra site no cartão.
    const accept = ({ url, hasSite }: ListLink) => !excluir.has(url) && !excluir.has(externalId(url) ?? "") && !(input.semSite && hasSite === true);
    // Com semSite, os cartões sem botões (hasSite null) são só candidatos: a maioria tem site. Rola até ter
    // confirmados sem site suficientes ou um estoque bem maior de candidatos.
    const enough = (links: ListLink[]) => !input.semSite
      ? links.length >= wanted
      : links.filter(l => l.hasSite === false).length >= wanted || links.length >= Math.min(60, wanted * 5);
    const { links: found, seen } = await collectLinks(page, input, accept, enough);
    // Confirmados sem site primeiro; os incertos depois, conferidos na página do lugar.
    const links = input.semSite ? [...found.filter(l => l.hasSite === false), ...found.filter(l => l.hasSite !== false)] : found;
    log(`${seen} lugares vistos na lista, ${links.length} para abrir${input.semSite ? ` (só sem site; ${found.filter(l => l.hasSite === false).length} confirmados pelo cartão)` : ""}`);
    for (const { url } of links) {
      if (leads.length >= input.target || input.isCancelled()) break;
      await pause(page, 800, 2_000);
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 }).catch(() => undefined);
      await checkBlocked(page);
      const lead = await readPlace(page, input, url);
      // O cartão pode esconder o site que a página do lugar mostra: com semSite, esse não ocupa vaga.
      if (input.semSite && lead?.website) { log(`pulado (tem site): ${lead.companyName}`); continue; }
      if (lead) leads.push(lead);
      log(`lugar ${leads.length}: ${lead?.companyName ?? "(sem título)"}`);
    }
    return leads;
  } catch (error) {
    if (error instanceof MapsActionRequired) retain = true;
    throw error;
  } finally { await mapsBrowser.release(input.sessionId, page, retain); }
}
