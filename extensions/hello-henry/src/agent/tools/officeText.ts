/*---------------------------------------------------------------------------------------------
 *  HelloHenry. MIT License.
 *  Text out of Excel and Word files, so read_file can show them. These files are zip archives of
 *  XML; this reads just enough of both formats to list every sheet's cells and every paragraph.
 *  No dependencies. Pure (bytes in, text out).
 *--------------------------------------------------------------------------------------------*/

import { inflateRawSync } from 'zlib';

/** Largest single entry we will unpack, so a crafted archive cannot exhaust memory. */
const MAX_ENTRY_BYTES = 64 * 1024 * 1024;
const MAX_ROWS_PER_SHEET = 5000;

/** Entries of a zip archive by name. Reads the central directory, then unpacks on demand. */
export function unzip(bytes: Uint8Array): Map<string, () => Buffer> {
	const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const out = new Map<string, () => Buffer>();
	// End of central directory record: found by scanning back from the end (a comment may follow it).
	let eocd = -1;
	for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) {
		if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
	}
	if (eocd < 0) { throw new Error('not a zip archive'); }
	const count = buf.readUInt16LE(eocd + 10);
	let at = buf.readUInt32LE(eocd + 16);
	for (let n = 0; n < count && at + 46 <= buf.length; n++) {
		if (buf.readUInt32LE(at) !== 0x02014b50) { break; }
		const method = buf.readUInt16LE(at + 10);
		const packed = buf.readUInt32LE(at + 20);
		const size = buf.readUInt32LE(at + 24);
		const nameLen = buf.readUInt16LE(at + 28);
		const extraLen = buf.readUInt16LE(at + 30);
		const commentLen = buf.readUInt16LE(at + 32);
		const local = buf.readUInt32LE(at + 42);
		const name = buf.toString('utf8', at + 46, at + 46 + nameLen);
		out.set(name, () => {
			if (size > MAX_ENTRY_BYTES) { throw new Error(`${name} is too large to read`); }
			if (local + 30 > buf.length || buf.readUInt32LE(local) !== 0x04034b50) { throw new Error(`${name} is damaged`); }
			const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
			const data = buf.subarray(start, start + packed);
			if (method === 0) { return data; }
			if (method === 8) { return inflateRawSync(data, { maxOutputLength: MAX_ENTRY_BYTES }); }
			throw new Error(`${name} uses an unsupported compression method`);
		});
		at += 46 + nameLen + extraLen + commentLen;
	}
	return out;
}

function decode(s: string): string {
	return s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_m, e: string) => {
		switch (e) {
			case 'amp': return '&';
			case 'lt': return '<';
			case 'gt': return '>';
			case 'quot': return '"';
			case 'apos': return '\'';
		}
		const code = e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
		return Number.isFinite(code) ? String.fromCodePoint(code) : '';
	});
}

function attr(tag: string, name: string): string | undefined {
	const m = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(tag);
	return m ? decode(m[1]) : undefined;
}

/** Text of every <t> inside a fragment (shared strings and inline strings split text into runs). */
function runs(xml: string): string {
	let s = '';
	// phonetic guides (<rPh>) repeat the text in another script; leave them out
	const body = xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '');
	for (const m of body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)) { s += decode(m[1]); }
	return s;
}

/** Built-in number formats that are dates or times. */
const DATE_FORMATS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58]);

/** For each cell style index: whether numbers in it are dates. */
function dateStyles(styles: string | undefined): boolean[] {
	if (!styles) { return []; }
	const custom = new Map<number, boolean>();
	for (const m of styles.matchAll(/<numFmt\b[^>]*>/g)) {
		const id = Number(attr(m[0], 'numFmtId'));
		// quoted text and colour or condition blocks can hold letters that are not date codes
		const code = (attr(m[0], 'formatCode') ?? '').replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '');
		custom.set(id, /[ymdhs]/i.test(code));
	}
	const xfs = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(styles)?.[1] ?? '';
	return [...xfs.matchAll(/<xf\b[^>]*>/g)].map(m => {
		const id = Number(attr(m[0], 'numFmtId') ?? 0);
		return custom.get(id) ?? DATE_FORMATS.has(id);
	});
}

function pad(n: number): string { return n < 10 ? `0${n}` : String(n); }

/** An Excel serial number as `2027-05-31` or `2027-05-31 17:05`. */
function serialToDate(serial: number, date1904: boolean): string {
	const days = Math.floor(serial);
	const ms = Math.round((serial - days) * 86400) * 1000;
	// Excel's day 1 is 1900-01-01 and it counts a 29 February 1900 that never existed
	const epoch = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
	const d = new Date(epoch + days * 86400000 + ms);
	const day = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
	const time = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
	if (days === 0) { return time; }
	return ms ? `${day} ${time}` : day;
}

function columnIndex(ref: string): number {
	let n = 0;
	for (const ch of ref) {
		const c = ch.charCodeAt(0);
		if (c < 65 || c > 90) { break; }
		n = n * 26 + (c - 64);
	}
	return n - 1;
}

export interface Sheet { readonly name: string; readonly lines: string[]; /** Rows past the per-sheet limit. */ readonly more: number }

/** Every sheet of a workbook, each row a line of ` | ` separated cells. */
export function xlsxSheets(bytes: Uint8Array): Sheet[] {
	const zip = unzip(bytes);
	const read = (name: string): string | undefined => zip.get(name)?.().toString('utf8');
	const workbook = read('xl/workbook.xml');
	if (!workbook) { throw new Error('not an Excel workbook'); }
	const date1904 = /<workbookPr\b[^>]*date1904="(1|true)"/.test(workbook);
	const shared = [...(read('xl/sharedStrings.xml') ?? '').matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>|<si\b[^>]*\/>/g)].map(m => runs(m[1] ?? ''));
	const isDate = dateStyles(read('xl/styles.xml'));
	const targets = new Map<string, string>();
	for (const m of (read('xl/_rels/workbook.xml.rels') ?? '').matchAll(/<Relationship\b[^>]*>/g)) {
		const id = attr(m[0], 'Id');
		const target = attr(m[0], 'Target');
		if (id && target) { targets.set(id, target.startsWith('/') ? target.slice(1) : `xl/${target}`); }
	}

	const out: Sheet[] = [];
	for (const m of workbook.matchAll(/<sheet\b[^>]*>/g)) {
		const name = attr(m[0], 'name') ?? 'Sheet';
		const path = targets.get(attr(m[0], 'r:id') ?? '');
		const xml = path ? read(path) : undefined;
		if (xml === undefined) { continue; }
		const lines: string[] = [];
		let more = 0;
		for (const row of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
			const cells: string[] = [];
			let next = 0;
			for (const c of row[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
				const ref = attr(c[1], 'r');
				const col = ref ? columnIndex(ref) : next;
				next = col + 1;
				const body = c[2] ?? '';
				const type = attr(c[1], 't');
				const raw = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body)?.[1];
				let text = '';
				if (type === 's') { text = raw !== undefined ? shared[Number(raw)] ?? '' : ''; }
				else if (type === 'inlineStr') { text = runs(body); }
				else if (type === 'b') { text = raw === '1' ? 'TRUE' : 'FALSE'; }
				else if (raw === undefined) {
					// a formula saved without its result: show the formula rather than nothing
					const formula = /<f\b[^>]*>([\s\S]*?)<\/f>/.exec(body)?.[1];
					if (formula) { text = `=${decode(formula)}`; }
				} else {
					const value = decode(raw);
					const n = Number(value);
					text = (type === undefined || type === 'n') && value !== '' && Number.isFinite(n) && isDate[Number(attr(c[1], 's') ?? -1)] ? serialToDate(n, date1904) : value;
				}
				if (text !== '') {
					while (cells.length < col) { cells.push(''); }
					cells[col] = text.replace(/\r?\n/g, ' / ');
				}
			}
			if (!cells.length) { continue; }
			if (lines.length >= MAX_ROWS_PER_SHEET) { more++; continue; }
			lines.push(cells.map(c => c ?? '').join(' | '));
		}
		out.push({ name, lines, more });
	}
	if (!out.length) { throw new Error('the workbook has no readable sheets'); }
	return out;
}

/** A workbook longer than this is shown as an outline, so one file cannot fill the model's context. */
export const OUTLINE_CHARS = 40_000;
const OUTLINE_ROWS = 3;

function sheetText(s: Sheet, rows = s.lines.length): string {
	const total = s.lines.length + s.more;
	const out = [`=== Sheet "${s.name}" (${total} rows with data)`, ...s.lines.slice(0, rows)];
	if (rows < s.lines.length) { out.push(`[${total - rows} more rows. Read them with sheet="${s.name}".]`); }
	else if (s.more) { out.push(`[${s.more} more rows not shown]`); }
	return out.join('\n');
}

/**
 * A workbook as text. With `sheet`, only that sheet. Without it, every sheet in full, unless that is
 * longer than OUTLINE_CHARS: then the first rows of each sheet and how to read one.
 */
export function xlsxToText(bytes: Uint8Array, sheet?: string): string {
	const sheets = xlsxSheets(bytes);
	if (sheet !== undefined && sheet !== '') {
		const want = sheet.trim().toLowerCase();
		const hit = sheets.find(s => s.name.toLowerCase() === want) ?? sheets.find(s => s.name.toLowerCase().includes(want)) ?? (/^\d+$/.test(want) ? sheets[Number(want) - 1] : undefined);
		if (!hit) { throw new Error(`no sheet named "${sheet}". Sheets: ${sheets.map(s => `"${s.name}"`).join(', ')}`); }
		return sheetText(hit);
	}
	const full = sheets.map(s => sheetText(s)).join('\n\n');
	if (full.length <= OUTLINE_CHARS) { return full; }
	return `[This workbook is large (${sheets.length} sheets, ${sheets.reduce((n, s) => n + s.lines.length + s.more, 0)} rows). Showing the first ${OUTLINE_ROWS} rows of each sheet. Call read_file again with sheet="<name>" to read one sheet in full.]\n\n`
		+ sheets.map(s => sheetText(s, OUTLINE_ROWS)).join('\n\n');
}

/** The paragraphs of a Word document, one per line; table cells are joined with ` | `. */
export function docxToText(bytes: Uint8Array): string {
	const xml = unzip(bytes).get('word/document.xml')?.().toString('utf8');
	if (xml === undefined) { throw new Error('not a Word document'); }
	const paragraph = (p: string): string => {
		let s = '';
		for (const m of p.matchAll(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>|<w:tab\b[^>]*\/>|<w:br\b[^>]*\/>/g)) {
			s += m[1] !== undefined ? decode(m[1]) : m[0].startsWith('<w:tab') ? '\t' : ' ';
		}
		return s;
	};
	const paragraphs = (part: string): string[] => [...part.matchAll(/<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g)].map(m => paragraph(m[1]));
	const lines: string[] = [];
	// Tables first become single lines, so their cells are not scattered as separate paragraphs.
	let rest = 0;
	for (const t of xml.matchAll(/<w:tbl\b[^>]*>([\s\S]*?)<\/w:tbl>/g)) {
		lines.push(...paragraphs(xml.slice(rest, t.index)));
		for (const row of t[1].matchAll(/<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/g)) {
			lines.push([...row[1].matchAll(/<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/g)].map(c => paragraphs(c[1]).filter(Boolean).join(' / ')).join(' | '));
		}
		rest = t.index + t[0].length;
	}
	lines.push(...paragraphs(xml.slice(rest)));
	return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Extensions this module turns into text. */
export const OFFICE_TEXT: Record<string, (bytes: Uint8Array, sheet?: string) => string> = { '.xlsx': xlsxToText, '.xlsm': xlsxToText, '.docx': bytes => docxToText(bytes) };

/** Largest office file read into memory. */
export const MAX_OFFICE_BYTES = 30 * 1024 * 1024;
