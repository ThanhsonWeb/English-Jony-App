// Rebuilds the exercises of an existing lesson (A2 v5) without touching its dialogue, audio, glossary or words.
// Usage: node scripts/course-kit/retask-lesson.mjs scripts/course-kit/specs/<course>/<lesson>.mjs
// The spec lists only the Fill Blank lines to change (`fills`, with feedback for new answers) and the new quiz (`mcs`, same shape as compile-lesson).
// Fill Blank lines that are not listed, and the Dialogue Cloze, are kept from the existing draft.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const CLIENT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const spec = (await import(pathToFileURL(path.resolve(process.argv[2])).href)).default;
const kind = ["dialogues", "stories"].find(k => fs.existsSync(path.join(CLIENT, "generated", k, spec.course, spec.id, "draft.json")));
if (!kind) throw new Error(`No draft for ${spec.course}/${spec.id}`);
const draftPath = path.join(CLIENT, "generated", kind, spec.course, spec.id, "draft.json");
const draft = JSON.parse(fs.readFileSync(draftPath, "utf8"));
const line = n => draft.dialogue[n - 1];
const link = n => ({ speaker: line(n).speaker, transcript: line(n).text, scene: line(n).scene, audioUrl: line(n).audioUrl });
const bi = ([vi, en]) => ({ vi, en });

const oldFills = new Map(draft.tasks.filter(t => t.type === "fillBlank").map(t => [t.dialogueLineId, t]));
const entries = []; // [lineNo, order, task]
for (const [lineNo, task] of oldFills) {
	const change = spec.fills.find(f => f.line === lineNo);
	if (!change) { entries.push([lineNo, 0, task]); continue; }
	const old = task.answers.map((answer, i) => [answer, [task.localized.blankFeedback.vi[i], task.localized.blankFeedback.en[i]]]);
	const text = line(lineNo).text; const parts = []; let pos = 0;
	for (const ans of change.ans) {
		const at = text.indexOf(ans, pos);
		if (at < 0) throw new Error(`${spec.id}: "${ans}" not found in line ${lineNo}`);
		parts.push(text.slice(pos, at)); pos = at + ans.length;
	}
	parts.push(text.slice(pos));
	const fb = change.ans.map(a => (change.fb && change.fb[a]) || old.find(([answer]) => answer === a)?.[1]);
	if (fb.some(x => !x)) throw new Error(`${spec.id}: no feedback for a new answer on line ${lineNo}`);
	const vi = fb.map(x => x[0]), en = fb.map(x => x[1]);
	entries.push([lineNo, 0, { ...task, parts, answers: change.ans, blankFeedback: vi,
		localized: { ...task.localized, blankFeedback: { vi, en } } }]);
}
for (const f of spec.fills) if (!oldFills.has(f.line)) throw new Error(`${spec.id}: line ${f.line} has no Fill Blank to change`);

for (const m of spec.mcs) {
	const options = m.opts.map(o => (Array.isArray(o) ? o : [o, o])[0]);
	const opts = m.opts.map(o => (Array.isArray(o) ? o : [o, o]));
	entries.push([m.line, 2, { dialogueLineId: m.line, type: "multipleChoice",
		quizType: m.type, showGrammarBeforeQuestion: m.type === "grammar", ...(m.play ? { playLineIds: m.play } : {}),
		question: m.q[0], options, answer: options[m.ans], optionFeedback: m.fb.map(x => x[0]),
		localized: { title: { vi: "Chọn đáp án đúng", en: "Choose the correct answer" }, instruction: { vi: "Chọn một đáp án đúng.", en: "Choose one correct answer." },
			question: bi(m.q), options: opts.map(([vi, en]) => ({ vi, en })), optionFeedback: m.fb.map(bi) },
		...link(m.line) }]);
}
entries.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
const cloze = draft.tasks.find(t => t.type === "dialogueCloze");
const others = draft.tasks.filter(t => !["fillBlank", "multipleChoice", "dialogueCloze"].includes(t.type));
if (others.length) throw new Error(`${spec.id}: unexpected task types, extend this tool first`);
draft.tasks = [...entries.map(([, , t]) => t), cloze].map((t, i) => { const { id, ...rest } = t; return { id: i + 1, ...rest }; });
draft.metadata.a2ContentRulesVersion = 5;
fs.writeFileSync(draftPath, JSON.stringify(draft, null, "\t") + "\n");
console.log(`retasked ${spec.course}/${spec.id}: ${draft.tasks.length} tasks`);
