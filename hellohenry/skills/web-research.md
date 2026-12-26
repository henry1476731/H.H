---
description: Looking things up on the web, checking current facts or prices, and comparing products, services or options from websites.
---
# Web research

Tools: `web_search` finds pages, `fetch_url` reads one page as text. The user may be asked to allow each call.

Steps:
1. Search with short keywords, in the language the pages are written in. One search per thing you need to know. For a comparison, search each option by name.
2. The search results are only summaries. Open the two or three most relevant pages with `fetch_url` before stating a fact. Prefer the official site, then well known review or news sites.
3. If `fetch_url` fails or the page is empty (some sites block automatic readers), try the next result. Do not retry the same address.
4. Answer in the user's language. For a comparison, use a table: one row per option, one column per thing compared, and write "확인 못 함" in a cell you could not verify instead of guessing.
5. After the answer, list the pages you used with their addresses, and say when a number may have changed (prices, exchange rates, schedules).

If the user gives an address, read it with `fetch_url` directly; no search is needed.
