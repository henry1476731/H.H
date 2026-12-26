"""Draws the HelloHenry mark (a speech bubble with one square corner and an H) and writes every icon file.
Usage: python make_icon.py <repo root> <preview dir>"""
import base64, io, sys
from PIL import Image, ImageDraw

repo, preview = sys.argv[1], sys.argv[2]
S = 1024
TOP, BOTTOM, CREAM = (214, 104, 62), (176, 66, 26), (255, 246, 230)


def bubble_mask(size, inset, big, small):
	"""A rounded square whose bottom-right corner is nearly square: the bubble's tail."""
	m = Image.new('L', (size, size), 0)
	d = ImageDraw.Draw(m)
	a, b = inset, size - inset
	d.rounded_rectangle((a, a, b, b), radius=big, fill=255)
	mid = size // 2
	d.rounded_rectangle((mid, mid, b, b), radius=small, fill=255)
	return m


def mark(color_top=TOP, color_bottom=BOTTOM, ink=CREAM, flat=None):
	img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
	grad = Image.new('RGBA', (S, S))
	gd = ImageDraw.Draw(grad)
	for y in range(S):
		t = y / (S - 1)
		c = flat or tuple(round(color_top[i] + (color_bottom[i] - color_top[i]) * t) for i in range(3))
		gd.line((0, y, S, y), fill=c + (255,))
	img.paste(grad, (0, 0), bubble_mask(S, 56, 270, 64))
	if ink is not None:
		d = ImageDraw.Draw(img)
		w = 118  # stroke of the H
		x1, x2, y1, y2 = 330, 694, 300, 724
		for x in (x1, x2):
			d.rounded_rectangle((x - w // 2, y1, x + w // 2, y2), radius=w // 2, fill=ink + (255,))
		d.rectangle((x1, 512 - w // 2 + 4, x2, 512 + w // 2 - 4), fill=ink + (255,))
	return img


def at(img, n):
	return img.resize((n, n), Image.LANCZOS)


m = mark()
at(m, 512).save(f'{preview}/hellohenry-512.png')
strip = Image.new('RGBA', (16 + 24 + 32 + 48 + 64 + 128 + 7 * 12, 152), (250, 244, 232, 255))
x = 12
for n in (16, 24, 32, 48, 64, 128):
	strip.paste(at(m, n), (x, 12), at(m, n)); x += n + 12
strip.save(f'{preview}/hellohenry-sizes.png')

# Windows
m.save(f'{repo}/resources/win32/code.ico', sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
at(m, 150).save(f'{repo}/resources/win32/code_150x150.png')
at(m, 70).save(f'{repo}/resources/win32/code_70x70.png')
# Linux, macOS, server
at(m, 512).save(f'{repo}/resources/linux/code.png')
m.save(f'{repo}/resources/darwin/code.icns')
at(m, 192).save(f'{repo}/resources/server/code-192.png')
at(m, 512).save(f'{repo}/resources/server/code-512.png')
m.save(f'{repo}/resources/server/favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])

# Installer pictures: the mark on the paper colour.
PAPER = (250, 244, 232)
for scale in (100, 125, 150, 175, 200, 225, 250):
	for kind in ('big', 'small'):
		path = f'{repo}/resources/win32/inno-{kind}-{scale}.bmp'
		w, h = Image.open(path).size
		bmp = Image.new('RGB', (w, h), PAPER)
		n = round(min(w, h) * (0.62 if kind == 'big' else 0.84))
		icon = at(m, n)
		bmp.paste(icon, ((w - n) // 2, (h - n) // 2 if kind == 'small' else round(h * 0.2)), icon)
		bmp.save(path)

# Editor watermark (shown when no file is open): the bare bubble, very faint.
for name, ink in (('light', (43, 33, 24)), ('dark', (240, 230, 214)), ('hcLight', (0, 0, 0)), ('hcDark', (255, 255, 255))):
	w = at(mark(flat=ink, ink=None), 260)
	hole = at(mark(flat=(0, 0, 0), ink=(255, 255, 255)), 260).convert('L')  # H cut out of the bubble
	alpha = Image.eval(w.getchannel('A'), lambda v: v)
	h_only = Image.eval(hole, lambda v: 255 if v > 128 else 0)
	alpha.paste(0, (0, 0), h_only)
	w.putalpha(alpha)
	buf = io.BytesIO(); w.save(buf, 'PNG')
	svg = f'<svg width="260" height="260" viewBox="0 0 260 260" xmlns="http://www.w3.org/2000/svg"><image width="260" height="260" opacity="0.07" href="data:image/png;base64,{base64.b64encode(buf.getvalue()).decode()}"/></svg>\n'
	open(f'{repo}/src/vs/workbench/browser/parts/editor/media/letterpress-{name}.svg', 'w', encoding='utf8', newline='\n').write(svg)
	if name == 'light':
		w.save(f'{preview}/hellohenry-watermark.png')
print('icons written')
