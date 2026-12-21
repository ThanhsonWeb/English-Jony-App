// Builds glossary.json from the prepared glossary-template.json and a hand-authored word list.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const CLIENT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
// Every glossary-data-*.mjs in this folder is merged (later files, sorted by name, win).
const KIT = path.dirname(fileURLToPath(import.meta.url));
const W = {}, P = [], S = {}, R = {};
for (const file of fs.readdirSync(KIT).filter(f => /^glossary-data-.*\.mjs$/.test(f)).sort()) {
	const d = await import(pathToFileURL(path.join(KIT, file)).href);
	Object.assign(W, d.words); P.push(...d.phrases); Object.assign(S, d.splits); Object.assign(R, d.roles);
}
const courses = process.argv.slice(2);
if (!courses.length) { console.error("Usage: node scripts/course-kit/build-glossary.mjs <courseId> [<courseId> ...]"); process.exit(1); }
let missing = new Set(), count = 0;

for (const course of courses) {
	for (const dialogue of fs.readdirSync(path.join(CLIENT, "generated/dialogues", course), { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name)) {
		const dir = path.join(CLIENT, "generated/dialogues", course, dialogue);
		// Never rewrite an approved (published) glossary.
		if (fs.existsSync(path.join(CLIENT, "app/_lib/dictionary/glossaries", course, `${dialogue}.json`)) && !process.env.FORCE) { console.log(`skip ${course}/${dialogue}: already published`); continue; }
		const t = JSON.parse(fs.readFileSync(path.join(dir, "glossary-template.json"), "utf8"));
		const key = `${course}/${dialogue}`;
		const entries = {};
		const toEntry = ([meaning, pos]) => ({ meaning, pos: [pos] });
		for (const [id, e] of Object.entries(t.entries)) {
			const spec = W[e.word];
			if (!spec) { missing.add(e.word); continue; }
			entries[id] = { word: e.word, ...toEntry(spec) };
		}
		// Split a repeated word whose sense differs on one line.
		for (const s of S[key] || []) {
			const line = t.lines[s.line];
			const idx = line.tokens.findIndex((tok, i) => tok.toLowerCase() === s.word && (s.nth ? line.words.slice(0, i).filter(w => w.startsWith(`word-${s.word}`)).length + 1 === s.nth : true));
			if (idx < 0) throw new Error(`${key}: split ${s.word} not found on line ${s.line}`);
			const id = `word-${s.word}-${s.suffix || 2}`;
			entries[id] = { word: s.word, meaning: s.meaning, pos: [s.pos] };
			line.words[idx] = id;
		}
		// Phrases: contiguous tokens separated only by single spaces in the source text.
		for (const [lineNo, line] of Object.entries(t.lines)) {
			line.phrases = [];
			const lower = line.tokens.map(x => x.toLowerCase());
			for (const [phrase, meaning] of P) {
				const parts = phrase.split(" ");
				for (let i = 0; i + parts.length <= lower.length; i++) {
					if (!parts.every((p, k) => lower[i + k] === p)) continue;
					const startAt = locate(line.text, line.tokens, i);
					const endTok = line.tokens[i + parts.length - 1];
					const span = line.text.slice(startAt, locate(line.text, line.tokens, i + parts.length - 1) + endTok.length);
					if (!span.toLowerCase().split(" ").join(" ") || /[.,!?;:]/.test(span)) continue;
					if (span.split(" ").length !== parts.length) continue;
					const id = `phrase-${phrase.replace(/ /g, "-")}`;
					entries[id] ||= { word: phrase, meaning, pos: ["phrase"] };
					line.phrases.push({ start: i, end: i + parts.length - 1, text: span, entry: id });
				}
			}
			line.phrases.sort((a, b) => a.start - b.start);
			// Drop overlapping phrases, keep the longer one.
			line.phrases = line.phrases.filter((p, i, arr) => !arr.some((q, j) => j !== i && q.start <= p.end && p.start <= q.end && (q.end - q.start > p.end - p.start || (q.end - q.start === p.end - p.start && j < i))));
		}
		const used = new Set(Object.values(t.lines).flatMap(l => [...l.words, ...l.phrases.map(p => p.entry)]));
		for (const id of Object.keys(entries)) if (!used.has(id)) delete entries[id];
		const characters = Object.fromEntries(Object.keys(t.characters).map(n => [n, { meaning: n, role: R[n] }]));
		const out = { schemaVersion: t.schemaVersion, lessonId: t.lessonId, dialogueId: t.dialogueId, characters, entries, lines: t.lines };
		fs.writeFileSync(path.join(dir, "glossary.json"), JSON.stringify(out, null, "\t") + "\n");
		count++;
	}
}
function locate(text, tokens, index) {
	let pos = 0;
	for (let i = 0; i <= index; i++) {
		const at = text.toLowerCase().indexOf(tokens[i].toLowerCase(), pos);
		if (i === index) return at;
		pos = at + tokens[i].length;
	}
}
console.log(`wrote ${count} glossaries; missing words: ${[...missing].join(", ") || "none"}`);
