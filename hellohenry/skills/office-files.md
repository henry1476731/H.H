---
description: Reading Excel (.xlsx, .xlsm) and Word (.docx) files, and answering questions about spreadsheets, budgets, schedules or tables in them.
---
# Excel and Word files

`read_file` opens these directly. Pass the full path, for example `C:\Users\Administrator\Desktop\plan.xlsx`.
Do not check that the file exists first and do not use the terminal: call `read_file` straight away. If the file is missing, read_file says so.

What comes back for Excel:
- One block per sheet, starting with `=== Sheet "name" (N rows with data)`.
- One line per row. Cells are separated by ` | `. An empty cell is an empty slot between two separators.
- Dates look like `2027-05-31`. A cell that starts with `=` is a formula whose result was not saved in the file: say the value is not stored, and work it out yourself from the cells it refers to if the user needs it.

Large workbooks: when the reply starts with "[This workbook is large", you only got the first rows of each sheet. Pick the sheet the question is about and call `read_file` again with `sheet` set to its name, for example `{"path": "C:\\...\\sales.xlsx", "sheet": "요약"}`. A long sheet comes in pages of 2000 lines: follow the "Call read_file again with offset=..." note to get the next page.

How to answer:
1. Read the whole file once. If the reply ends with "Call read_file again with offset=...", do that until you have what the question needs.
2. Say which sheet each fact comes from.
3. Copy numbers exactly. When you add or compare numbers, show the sum you did.
4. If the question is broad ("확인해봐", "what is in this file"), give a short overview: what the file is for, the sheets, and the three to five most important facts.

Word files come back as one line per paragraph. Table rows are single lines with cells separated by ` | `.

Not supported by read_file: `.xls` (old Excel), `.pdf`, `.pptx`, `.hwp`. For PDF and PowerPoint load the skill `pdf-and-slides`.
