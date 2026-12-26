# HelloHenry

A personal AI assistant and code editor. It runs on models you connect yourself: a local model through Ollama or LM Studio, any OpenAI-compatible server, an API key, or an agent CLI you already use.

## Modes

- **Chat**: a general assistant. Talks about anything and changes no files.
- **Agent, Plan, Debug, Ask**: the coding agent. Reads, searches and edits the open folder and runs commands.

Switch with the mode menu in the chat box, or type `/chat`, `/agent`, `/plan`, `/debug` or `/ask`.

## Build from source (Windows)

Needs Node 24, Python, and Visual Studio with the C++ workload, a Windows SDK and the Spectre-mitigated libraries.

```
npm ci
cd extensions/hello-henry && npm ci && npm run build && cd ../..
npm run compile
scripts\code.bat
```

Installer:

```
npm run gulp vscode-win32-x64-min
npm run gulp vscode-win32-x64-inno-updater
npm run gulp vscode-win32-x64-user-setup
```

The setup program lands in `.build/win32-x64/user-setup`.

## Where things live

| What | Where |
|---|---|
| Name and app identifiers | `product.json` |
| Assistant persona and mode prompts | `extensions/hello-henry/src/agent/prompts.ts` |
| Chat panel look | `extensions/hello-henry/webview/src/chat/chat.css` (the "HelloHenry skin" block) |
| Color themes | `extensions/theme-hello-henry/themes` |
| App icons | `resources/win32`, `resources/linux`, `resources/darwin` |
| Icon generator | `hellohenry/branding/make_icon.py` (`python make_icon.py <repo root> <preview folder>`, needs Pillow) |
| Local model persona | `hellohenry/model/Modelfile` (`ollama create hellohenry -f Modelfile`) |

This personal build checks for no updates, counts no installs, downloads no news and sends no problem reports.

## License

MIT. See [LICENSE.txt](LICENSE.txt).
