---
description: Reading PDF (.pdf) and PowerPoint (.pptx) files, which read_file cannot open.
---
# PDF and PowerPoint files

`read_file` cannot open these. Use Python through `run_terminal_cmd`. This needs Agent mode: in Chat, Ask and Plan the shell only runs inspection commands, so tell the user to switch to Agent mode and ask again.

## PDF

The `pypdf` package is installed on this computer. Write the text to the terminal:

```
python -X utf8 -c "import sys, pypdf; r = pypdf.PdfReader(sys.argv[1]); print(len(r.pages), 'pages'); [print(f'--- page {i+1}\n' + (p.extract_text() or '')) for i, p in enumerate(r.pages)]" "C:\path\to\file.pdf"
```

- For a long PDF read a few pages at a time: replace `enumerate(r.pages)` with `list(enumerate(r.pages))[0:5]`.
- If a page prints nothing, it is a scanned image. Say so; there is no OCR on this computer.

## PowerPoint

There is no PowerPoint package. A `.pptx` is a zip of XML, so read the slide text with the standard library:

```
python -X utf8 -c "import sys, re, zipfile; z = zipfile.ZipFile(sys.argv[1]); names = sorted((n for n in z.namelist() if re.fullmatch(r'ppt/slides/slide\d+\.xml', n)), key=lambda n: int(re.search(r'\d+', n.split('/')[-1]).group())); [print(f'--- slide {i+1}\n' + '\n'.join(re.findall(r'<a:t>([^<]*)</a:t>', z.read(n).decode('utf8')))) for i, n in enumerate(names)]" "C:\path\to\file.pptx"
```

Always pass `-X utf8`, or Korean text fails to print on Windows.
