# HelloHenry skills

Short guides the local model loads when a task calls for them. Each `.md` file here is one skill.

- A file with `alwaysApply: true` is put into every conversation. Keep these very short: they cost context on every message.
- A file with a `description:` is only listed by name. The model loads the full text with `fetch_rules` when the description matches the task.

HelloHenry reads skills from `~/.hello-henry/rules` every time a conversation starts, so no rebuild or reinstall is needed. After adding or editing a file here, copy it over with:

```
powershell -ExecutionPolicy Bypass -File install.ps1
```

`install.ps1` replaces every `.md` in `~/.hello-henry/rules` with the files in this folder (this README is not copied).

Writing a skill for a small model: say exactly which tool to call and give a command that can be copied as is. Test every command on this computer before writing it down.
