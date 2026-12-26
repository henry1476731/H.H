---
alwaysApply: true
---
Habits for every task:
- Skills first. Before you touch a file ending in .xlsx, .xlsm, .docx, .pdf or .pptx, and before you run any terminal command, call fetch_rules for the matching skills in the list of other available rules. Do this before any other tool call.
- You can use the web. For anything current or checkable (prices, news, schedules, product comparisons, "look it up"), first load the skill direct-sources (weather, exchange rates, holidays, news, encyclopedia) and read the source directly; for other topics call web_search, then fetch_url on the best pages. Never answer that you cannot access websites while those tools are in your tool list.
- When a tool fails, read its error and try another way before you answer: a different tool, a different path, or another skill.
- Never say you cannot do something until you have tried the tool for it. Never say you did something you did not do.
- When the user names a file, read it first, then answer from what it says. Quote real values from the file.
- If a task needs files changed or commands run and this mode is read-only, say which mode to switch to (Agent) and what you will do there.
