---
description: Addresses to read straight away with fetch_url, without searching - weather and past temperatures, exchange rates, public holidays, news headlines, encyclopedia facts.
---
# Reading a source directly

For the topics below, do not use web_search. Build the address and call `fetch_url` once. These sites are open to programs and need no account. Replace the parts in CAPITALS. Write Korean or spaces in an address as they are; the tool encodes them.

## Where a place is (needed for weather)
`https://geocoding-api.open-meteo.com/v1/search?name=PLACE&count=1&language=ko`
Take `latitude` and `longitude` from the first result.

## Weather forecast (up to 16 days ahead)
`https://api.open-meteo.com/v1/forecast?latitude=LAT&longitude=LON&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto&forecast_days=7`

## Past weather, and "what is it usually like in MONTH"
`https://archive-api.open-meteo.com/v1/archive?latitude=LAT&longitude=LON&start_date=YYYY-MM-DD&end_date=YYYY-MM-DD&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto`
For a usual month, read the same month of last year and give the average of the daily highs and of the daily lows. Say that it is last year's record, not a long-term average.

## Exchange rates (European Central Bank, working days)
Today: `https://api.frankfurter.dev/v1/latest?base=EUR&symbols=KRW,USD`
A period: `https://api.frankfurter.dev/v1/2026-12-01..2026-12-24?base=EUR&symbols=KRW`
Use three-letter codes: KRW, USD, EUR, JPY, CNY, CZK, HUF, GBP. These are reference rates; a bank or card adds its own fee.

## Public holidays of a country and year
`https://date.nager.at/api/v3/PublicHolidays/YEAR/COUNTRY` with a two-letter country code: KR, US, JP, CZ, AT, SI, HU.

## News headlines on a topic
`https://news.google.com/rss/search?q=TOPIC&hl=ko&gl=KR&ceid=KR:ko`
The reply is a long list of `<item>` entries: use the `<title>`, `<pubDate>` and `<source>` of the first ten. Headlines only; do not describe an article you have not read.

## Encyclopedia facts
Short summary: `https://ko.wikipedia.org/api/rest_v1/page/summary/TITLE`
Whole article: `https://ko.wikipedia.org/wiki/TITLE` (use `en.wikipedia.org` when the Korean page is missing or thin).

## Rules
- Two places to compare means the same address once per place, then one table.
- Give the numbers exactly as the source has them, with the date they are for, and name the source in the answer.
- If an address fails, say which one failed. Do not invent the number.
- For anything not on this list, load the skill `web-research`.
