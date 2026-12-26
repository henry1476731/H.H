/*---------------------------------------------------------------------------------------------
 *  HelloHenry. MIT License.
 *  Web search without an account or key: asks DuckDuckGo's plain HTML page and reads the result list.
 *--------------------------------------------------------------------------------------------*/

import { htmlToText } from '../../context/html';
import { clip, num, str, type ToolDef } from './types';

interface Args { query?: string; max_results?: number }

export interface SearchHit { readonly title: string; readonly url: string; readonly snippet: string }

const ENDPOINT = 'https://html.duckduckgo.com/html/';

/** The real address behind a result link (the page wraps some links in its own redirect). */
function target(href: string): string {
	const h = href.replace(/&amp;/g, '&');
	const m = /[?&]uddg=([^&]+)/.exec(h);
	if (m) { try { return decodeURIComponent(m[1]); } catch { /* keep the link as written */ } }
	return h.startsWith('//') ? 'https:' + h : h;
}

/** Results from DuckDuckGo's HTML page. Pure. */
export function parseSearchResults(html: string, limit: number): SearchHit[] {
	const out: SearchHit[] = [];
	const links = [...html.matchAll(/<a\b[^>]*class="result__a"[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)];
	const snippets = [...html.matchAll(/<a\b[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g)];
	for (let i = 0; i < links.length && out.length < limit; i++) {
		const url = target(links[i][1]);
		// sponsored entries point back at the search engine
		if (!/^https?:\/\//i.test(url) || /duckduckgo\.com\/y\.js/.test(url)) { continue; }
		out.push({ title: htmlToText(links[i][2]).trim(), url, snippet: htmlToText(snippets[i]?.[1] ?? '').replace(/\s+/g, ' ').trim() });
	}
	return out;
}

/** Results from Brave's page. Its links are hidden behind a redirect, so the address is rebuilt from the shown breadcrumb. Pure. */
export function parseBraveResults(html: string, limit: number): SearchHit[] {
	const out: SearchHit[] = [];
	for (const block of html.split('<div class="snippet ').slice(1)) {
		if (out.length >= limit) { break; }
		if (!block.slice(0, 300).includes('data-type="web"')) { continue; }
		const crumb = htmlToText((/<cite[^>]*>([\s\S]*?)<\/cite>/.exec(block)?.[1] ?? '').replace(/<!--[\s\S]*?-->/g, '')).replace(/\s+/g, ' ').trim();
		const title = /search-snippet-title[^"]*"[^>]*title="([^"]*)"/.exec(block)?.[1];
		if (!crumb || !title) { continue; }
		const parts = crumb.split(' › ');
		// a breadcrumb with spaces in it is a label, not a path: keep only the site
		const url = parts.slice(1).some(x => /\s/.test(x)) ? parts[0] + '/' : parts.join('/');
		if (!/^https?:\/\//i.test(url)) { continue; }
		const desc = /class="(?:[^"]*\s)?(?:snippet-description|generic-snippet|content)[^"]*"[^>]*>([\s\S]*?)<\/div>/.exec(block)?.[1] ?? '';
		out.push({ title: htmlToText(title).trim(), url, snippet: htmlToText(desc.replace(/<!--[\s\S]*?-->/g, '')).replace(/\s+/g, ' ').trim() });
	}
	return out;
}

/** Results from Wikipedia's search interface (JSON). Pure. */
export function parseWikipediaResults(json: string, limit: number): SearchHit[] {
	let data: { query?: { search?: { title?: string; snippet?: string }[] } };
	try { data = JSON.parse(json) as typeof data; } catch { return []; }
	const out: SearchHit[] = [];
	for (const r of data.query?.search ?? []) {
		if (out.length >= limit || !r.title) { continue; }
		const snippet = htmlToText(r.snippet ?? '').replace(/\s+/g, ' ').trim();
		const lang = /[\uac00-\ud7a3]/.test(r.title + snippet) ? 'ko' : 'en';
		out.push({ title: r.title + ' (Wikipedia)', url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(r.title.replace(/ /g, '_'))}`, snippet });
	}
	return out;
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

interface Engine {
	readonly name: string;
	/** Earliest time of the next request: search pages refuse callers that ask too fast. */
	nextAt: number;
	/** Set after the service refused us; no requests go out until then. */
	blockedUntil: number;
	readonly gapMs: number;
	fetch(query: string, signal: AbortSignal): Promise<Response>;
	parse(html: string, limit: number): SearchHit[];
}

const ENGINES: Engine[] = [
	{
		name: 'DuckDuckGo', nextAt: 0, blockedUntil: 0, gapMs: 4000, parse: parseSearchResults,
		fetch: (query, signal) => fetch(ENDPOINT, { method: 'POST', signal, headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': UA, accept: 'text/html' }, body: 'q=' + encodeURIComponent(query) }),
	},
	{
		name: 'Brave', nextAt: 0, blockedUntil: 0, gapMs: 3000, parse: parseBraveResults,
		fetch: (query, signal) => fetch('https://search.brave.com/search?q=' + encodeURIComponent(query), { signal, headers: { 'user-agent': UA, accept: 'text/html' } }),
	},
	{
		// An encyclopedia, not a full web search, but it has an open interface that does not refuse programs:
		// the last resort when both search pages are refusing us.
		name: 'Wikipedia', nextAt: 0, blockedUntil: 0, gapMs: 500, parse: parseWikipediaResults,
		fetch: (query, signal) => fetch(`https://${/[\uac00-\ud7a3]/.test(query) ? 'ko' : 'en'}.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=10&srsearch=` + encodeURIComponent(query), { signal, headers: { 'user-agent': 'HelloHenry/0.1 (desktop assistant)', accept: 'application/json' } }),
	},
];
const BLOCK_MS = 10 * 60 * 1000;

const cache = new Map<string, { at: number; text: string; count: number }>();
const CACHE_MS = 10 * 60 * 1000;
/** Searches per chat in the last few minutes: a small model can get stuck searching instead of answering. */
const recent = new Map<string, number[]>();
const BUDGET = 8;
const BUDGET_MS = 5 * 60 * 1000;

const STOP = 'Do not call web_search again for this request. Use fetch_url on a page you already have, or answer with what you know and tell the user the search did not work.';

function sleep(ms: number, signal: AbortSignal): Promise<void> {
	return new Promise(resolve => {
		const t = setTimeout(resolve, ms);
		signal.addEventListener('abort', () => { clearTimeout(t); resolve(); }, { once: true });
	});
}

/** One search on the first engine that is not refusing us. Returns the hits, or undefined when every engine is unavailable. */
async function search(query: string, limit: number, signal: AbortSignal): Promise<SearchHit[] | undefined> {
	for (const engine of ENGINES) {
		const now = Date.now();
		if (engine.blockedUntil > now) { continue; }
		const wait = engine.nextAt - now;
		engine.nextAt = Math.max(now, engine.nextAt) + engine.gapMs;
		if (wait > 0) { await sleep(wait, signal); }
		if (signal.aborted) { return []; }
		try {
			const res = await engine.fetch(query, AbortSignal.any([signal, AbortSignal.timeout(20000)]));
			// 200 with results is the only good answer; 202 is a "prove you are human" page
			const hits = res.status === 200 ? engine.parse(await res.text(), limit) : [];
			if (hits.length) { return hits; }
			// refused, or an empty page that is most likely a challenge: leave this engine alone for a while
			engine.blockedUntil = Date.now() + BLOCK_MS;
		} catch {
			if (signal.aborted) { return []; }
			engine.blockedUntil = Date.now() + BLOCK_MS;
		}
	}
	return undefined;
}

export const webSearch: ToolDef<Args> = {
	readOnly: true,
	schema: {
		name: 'web_search',
		description: 'Search the web and get a list of results (title, address, short summary). Use it for current facts, prices, news, comparisons, or to find the page to read. Then read a result in full with fetch_url. Searching is slow and limited: plan two or three good searches, never repeat one.',
		parameters: {
			type: 'object',
			properties: {
				query: { type: 'string', description: 'What to search for. Short keywords work best; use the language the answers are likely written in.' },
				max_results: { type: 'integer', description: 'How many results to return (default 8, at most 15).' },
			},
			required: ['query'],
		},
	},
	async run(args, ctx) {
		const query = str(args.query)?.trim();
		if (!query) { return { content: 'Missing required argument: query', isError: true }; }
		const limit = Math.min(15, Math.max(1, Math.floor(num(args.max_results) ?? 8)));
		const key = query.toLowerCase();
		const hit = cache.get(key);
		if (hit && Date.now() - hit.at < CACHE_MS) {
			hit.count++;
			return hit.count > 2
				? { content: `You have already searched "${query}" ${hit.count} times and the result does not change. ${STOP}`, isError: true }
				: { content: hit.text + '\n\n(You searched this before; this is the same result.)', output: 'same as before' };
		}
		const times = (recent.get(ctx.chatId) ?? []).filter(t => Date.now() - t < BUDGET_MS);
		if (times.length >= BUDGET) { return { content: `Search limit reached (${BUDGET} searches in a few minutes). ${STOP}`, isError: true }; }
		times.push(Date.now());
		recent.set(ctx.chatId, times);
		const hits = await search(query, limit, ctx.signal);
		if (ctx.signal.aborted) { return { content: 'Search cancelled.', isError: true }; }
		if (!hits) { return { content: `Web search is not available right now: the search services are refusing automatic requests from this computer, usually for a few minutes. ${STOP}`, isError: true }; }
		const body = hits.map((h, i) => `${i + 1}. ${h.title}\n   ${h.url}${h.snippet ? '\n   ' + h.snippet : ''}`).join('\n');
		const text = `Search results for "${query}":\n${body}\n\nThese are short summaries. Read the pages that matter with fetch_url before you state facts, and say which page each fact came from.`;
		cache.set(key, { at: Date.now(), text, count: 1 });
		return { content: text, output: `${hits.length} results` };
	},
	title(args, status) {
		const q = clip(args.query ?? '', 50);
		return status === 'done' ? `Searched ${q}` : `Searching ${q}`;
	},
};
