---
description: Facts about this computer: where the user's folders are, which shell and programs are installed, and how to run Python or Node commands on it.
---
# This computer

- Windows 11. The shell is PowerShell. Paths use backslashes; quote any path with spaces.
- The user's folders: Desktop `C:\Users\Administrator\Desktop`, Documents `C:\Users\Administrator\Documents`, Downloads `C:\Users\Administrator\Downloads`. When the user says "바탕화면" they mean the Desktop folder.
- Python 3.14 runs as `python`. Installed packages worth knowing: `openpyxl` (Excel), `pypdf` (PDF), `PIL` (images). Not installed: `pandas`, `requests`, `python-docx`, `python-pptx`. Use the standard library instead of installing packages, unless the user asks you to install.
- Add `-X utf8` to every `python` command that prints Korean.
- Node.js 24 runs as `node`; `npm` and `git` are installed.
- You are HelloHenry, running on a local model through Ollama on this computer's GPU. The model itself is offline, but you can reach the web with the tools `web_search` and `fetch_url` when they are in your tool list.

PowerShell notes:
- Chain commands with `;`. `&&` does not work in this PowerShell.
- List a folder with `Get-ChildItem`, find files with `Get-ChildItem -Recurse -Filter "*.xlsx"`.
