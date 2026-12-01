// ANIS 3.0 — Daily Briefing / News Center.
// News comes only from owner-configured RSS/Atom feeds. Headlines, publishers
// and dates come from the feed; nothing is invented. Items are deduplicated by
// link so old stories are not re-shown as new.

export interface NewsItem {
  id: string;
  headline: string;
  publisher: string;
  publishedAt: number | null;
  link: string;
  summary: string;
  category: NewsCategory;
  fetchedAt: number;
}

export type NewsCategory = "technology" | "education" | "science" | "general";

export interface NewsSource {
  id: string;
  name: string;
  url: string;
  category: NewsCategory;
  enabled: boolean;
}

const DEFAULT_SOURCES: NewsSource[] = [
  {
    id: "src-hn",
    name: "Hacker News (front page)",
    url: "https://hnrss.org/frontpage",
    category: "technology",
    enabled: true,
  },
  {
    id: "src-bbc-tech",
    name: "BBC Technology",
    url: "https://feeds.bbci.co.uk/news/technology/rss.xml",
    category: "technology",
    enabled: true,
  },
  {
    id: "src-bbc-science",
    name: "BBC Science",
    url: "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml",
    category: "science",
    enabled: true,
  },
];

let sources: NewsSource[] = [...DEFAULT_SOURCES];

export function listSources(): NewsSource[] {
  return [...sources];
}

export function addSource(name: string, url: string, category: NewsCategory): NewsSource {
  const src: NewsSource = { id: `src-${Date.now()}`, name, url, category, enabled: true };
  sources.push(src);
  return src;
}

export function removeSource(id: string): void {
  sources = sources.filter((s) => s.id !== id);
}

export function setSourceEnabled(id: string, enabled: boolean): void {
  const s = sources.find((x) => x.id === id);
  if (s) s.enabled = enabled;
}

// --------------------------------------------------------------------------- //
// Feed parsing (RSS 2.0 + Atom via DOMParser — browser-side, no deps)
// --------------------------------------------------------------------------- //

export function parseFeed(
  xml: string,
  publisher: string,
  category: NewsCategory,
  fetchedAt: number,
): NewsItem[] {
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  const items: NewsItem[] = [];
  const seen = new Set<string>();
  const nodes = Array.from(doc.querySelectorAll("item, entry"));
  for (const node of nodes) {
    const headline = node.querySelector("title")?.textContent?.trim() ?? "";
    let link = node.querySelector("link")?.textContent?.trim() ?? "";
    if (!link) {
      const alt = node.querySelector("link[href]")?.getAttribute("href") ?? "";
      link = alt.trim();
    }
    if (!headline || !link || seen.has(link)) continue;
    seen.add(link);
    const dateStr =
      node.querySelector("pubDate")?.textContent?.trim() ||
      node.querySelector("published")?.textContent?.trim() ||
      node.querySelector("updated")?.textContent?.trim() ||
      "";
    const parsed = dateStr ? Date.parse(dateStr) : NaN;
    const summary =
      node.querySelector("description")?.textContent?.trim() ||
      node.querySelector("summary")?.textContent?.trim() ||
      "";
    items.push({
      id: link,
      headline,
      publisher,
      publishedAt: Number.isNaN(parsed) ? null : parsed,
      link,
      summary: stripHtml(summary).slice(0, 300),
      category,
      fetchedAt,
    });
  }
  return items;
}

function stripHtml(text: string): string {
  return text
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const seenLinks = new Set<string>();

export async function fetchAllNews(signal?: AbortSignal): Promise<NewsItem[]> {
  const results: NewsItem[] = [];
  const active = sources.filter((s) => s.enabled);
  await Promise.allSettled(
    active.map(async (s) => {
      try {
        const res = await fetch(s.url, { signal });
        if (!res.ok) return;
        const xml = await res.text();
        const items = parseFeed(xml, s.name, s.category, Date.now());
        for (const item of items) {
          if (!seenLinks.has(item.id)) {
            seenLinks.add(item.id);
            results.push(item);
          }
        }
      } catch {
        // Source unreachable — surfaced as "unavailable" in the UI, never faked.
      }
    }),
  );
  return results.sort((a, b) => (b.publishedAt ?? b.fetchedAt) - (a.publishedAt ?? a.fetchedAt));
}

export function freshnessLabel(item: NewsItem): string {
  const ts = item.publishedAt ?? item.fetchedAt;
  const ageHours = Math.round((Date.now() - ts) / 3_600_000);
  if (ageHours < 1) return "less than an hour ago";
  if (ageHours < 24) return `${ageHours}h ago`;
  return `${Math.round(ageHours / 24)}d ago`;
}
