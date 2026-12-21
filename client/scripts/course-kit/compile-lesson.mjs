// Expands a compact lesson spec into a full StudyJony draft.json.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const CLIENT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const spec = (await import(pathToFileURL(path.resolve(process.argv[2])).href)).default;
const a2 = spec.level === "a2";
const base = spec.base;
const scene = `${base}/${spec.id}/bg.webp`;
const thumbnail = `${base}/thumbnails/${spec.id}.webp`;
const counts = {};
const lines = spec.lines.map(([speaker, text, translation, practicePriority], i) => {
	const key = speaker.toLowerCase();
	counts[key] = (counts[key] || 0) + 1;
	return { id: i + 1, speaker, text, translation, practicePriority, scene,
		audioUrl: `/dialogue/${spec.course}/${spec.id}/audio/${key}-${String(counts[key]).padStart(2, "0")}.mp3` };
});
const line = n => lines[n - 1];
const link = n => ({ speaker: line(n).speaker, transcript: line(n).text, scene, audioUrl: line(n).audioUrl });
const bi = ([vi, en]) => ({ vi, en });

function shuffle(tiles) {
	let seed = tiles.join("").length * 7 + 3;
	for (let tries = 0; tries < 50; tries++) {
		const out = [...tiles];
		for (let i = out.length - 1; i > 0; i--) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; const j = seed % (i + 1); [out[i], out[j]] = [out[j], out[i]]; }
		if (out.join(" ") !== tiles.join(" ")) return out;
	}
	return tiles.reverse();
}

const entries = []; // [lineNo, order, task]
for (const f of spec.fills) {
	const text = line(f.line).text; const parts = []; let pos = 0;
	for (const ans of f.ans) {
		const at = text.indexOf(ans, pos);
		if (at < 0) throw new Error(`${spec.id}: "${ans}" not found in line ${f.line}`);
		parts.push(text.slice(pos, at)); pos = at + ans.length;
	}
	parts.push(text.slice(pos));
	const vi = f.fb.map(x => x[0]), en = f.fb.map(x => x[1]);
	entries.push([f.line, 0, { dialogueLineId: f.line, type: "fillBlank",
		...(a2 ? { instruction: "Nghe và điền các từ còn thiếu." } : {}),
		localized: { title: { vi: "Điền từ còn thiếu", en: "Fill in the blanks" },
			instruction: a2 ? { vi: "Nghe và điền các từ còn thiếu.", en: "Listen and fill in the missing words." } : { vi: "Nghe câu thoại và điền từ còn thiếu.", en: "Listen to the line and fill in the missing words." },
			blankFeedback: { vi, en } },
		parts, answers: f.ans, blankFeedback: vi, ...link(f.line) }]);
}
for (const a of spec.arrange || []) {
	const tiles = line(a.line).text.split(" ");
	entries.push([a.line, 1, { dialogueLineId: a.line, type: "arrangeWords",
		instruction: "Sắp xếp các từ thành câu đúng.", explanation: a.exp[0],
		localized: { title: { vi: "Sắp xếp câu", en: "Arrange the words" }, instruction: { vi: "Sắp xếp các từ thành câu đúng.", en: "Put the words in the correct order." }, explanation: bi(a.exp) },
		words: shuffle(tiles), answer: line(a.line).text, ...link(a.line) }]);
}
const catOf = { comprehension: "comprehension", intent: "comprehension", grammar: "grammar", response: "usage" };
for (const m of spec.mcs) {
	const local = m.type === "comprehension" || m.type === "intent";
	const opts = m.opts.map(o => local ? o : [o, o]);
	const options = opts.map(o => o[0]);
	entries.push([m.line, 2, { dialogueLineId: m.line, type: "multipleChoice",
		...(a2 ? {} : { mcCategory: catOf[m.type], ...(m.target ? { mcTarget: m.target } : {}) }),
		quizType: m.type, showGrammarBeforeQuestion: m.type === "grammar", ...(m.play ? { playLineIds: m.play } : {}),
		question: m.q[0], options, answer: options[m.ans], optionFeedback: m.fb.map(x => x[0]),
		localized: { title: { vi: "Chọn đáp án đúng", en: "Choose the correct answer" }, instruction: { vi: "Chọn một đáp án đúng.", en: "Choose one correct answer." },
			question: bi(m.q), options: opts.map(([vi, en]) => ({ vi, en })), optionFeedback: m.fb.map(bi) },
		...link(m.line) }]);
}
entries.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
const tasks = entries.map(([, , t], i) => ({ id: i + 1, ...t }));
let blankId = 0; const clozeAt = new Map((spec.cloze).map(([n, w]) => [n, w]));
tasks.push({ id: tasks.length + 1, type: "dialogueCloze",
	localized: { title: { vi: "Ôn tập hội thoại", en: "Review the dialogue" }, instruction: { vi: "Hoàn thành các chỗ trống trong hội thoại.", en: "Complete the blanks in the dialogue." } },
	lines: lines.map(l => {
		const w = clozeAt.get(l.id); if (!w) return { dialogueLineId: l.id, speaker: l.speaker, parts: [l.text] };
		const at = l.text.indexOf(w); if (at < 0) throw new Error(`${spec.id}: cloze "${w}" not in line ${l.id}`);
		return { dialogueLineId: l.id, speaker: l.speaker, parts: [l.text.slice(0, at), { id: String(++blankId), blank: w }, l.text.slice(at + w.length)].filter((p, i) => i === 1 || p !== "") };
	}) });

const draft = {
	metadata: { courseId: spec.course, dialogueId: spec.id, title: spec.titleVi, level: spec.level, situation: spec.situationVi, scene, thumbnail,
		...(a2 ? { a2ContentRulesVersion: spec.a2RulesVersion ?? 4 } : { a1ContentRulesVersion: 6 }), localizationVersion: 1, ...(a2 ? {} : { teachesContractions: [] }),
		localized: { courseTitle: spec.courseTitle,
			courseDescription: spec.courseDescription,
			title: { vi: spec.titleVi, en: spec.titleEn }, description: { vi: spec.situationVi, en: spec.situationEn } },
		contextualGlossaryVersion: 1 },
	dialogue: lines,
	usefulWords: spec.words.map(([word, pronunciation, meaning, example, exampleVietnamese]) => ({ word, pronunciation, meaning, example, exampleVietnamese })),
	tasks,
	grammarNotes: spec.grammar.map(g => ({ title: g.t[0], explanation: g.x[0], example: g.ex, category: "grammar", extraExample: g.extra[0],
		localized: { title: bi(g.t), explanation: bi(g.x), extraExample: { vi: g.extra[1], en: g.extra[0] } } })),
};
const out = path.join(CLIENT, "generated/dialogues", spec.course, spec.id);
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "draft.json"), JSON.stringify(draft, null, "\t") + "\n");
console.log(`wrote ${spec.course}/${spec.id}: ${lines.length} lines, ${tasks.length} tasks`);
