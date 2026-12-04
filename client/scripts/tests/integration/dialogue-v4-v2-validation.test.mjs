import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { validateDialogue } from "../../validate-dialogue.mjs";
import { buildDialoguePrompt } from "../../prompts/dialogue-generator.mjs";
import a1Config from "../../config/dialogues/greetings-and-introductions.mjs";
import a2Config from "../../config/dialogues/greetings-and-introductions-a2.mjs";

function fixture(course) {
	return JSON.parse(fs.readFileSync(new URL(`../../../app/[locale]/(main)/dialogue/_data/dialogues/${course}/meeting-for-the-first-time.json`, import.meta.url), "utf8"));
}

test("legacy A1 v3 and A2 v1 fixtures remain valid", () => {
	for (const course of ["greetings-and-introductions", "greetings-and-introductions-a2"]) {
		assert.deepEqual(validateDialogue(fixture(course), { requireLocalization: true }).errors, []);
	}
});

test("new prompts advertise their gated rules and matching JSON shape", () => {
	for (const [config, version, words] of [[a1Config, '"a1ContentRulesVersion": 4', "3-4 blanks"], [a2Config, '"a2ContentRulesVersion": 2', "5-7 blanks"]]) {
		const prompt = buildDialoguePrompt({ ...config, ...config.dialogues[0] });
		assert.ok(prompt.includes(version));
		assert.ok(prompt.includes(words));
		if (config.level === "a2") {
			assert.ok(prompt.includes('"blankFeedback": { "vi":'));
			assert.ok(prompt.includes('"distractors":'));
		}
	}
});

test("A1 v4 checks task count, grammar notes, cloze count and feedback", () => {
	const data = fixture("greetings-and-introductions");
	data.metadata.a1ContentRulesVersion = 4;
	data.grammarNotes = [];
	data.tasks.at(-1).distractors = ["other"];
	const choice = data.tasks.find(task => task.type === "multipleChoice");
	delete choice.optionFeedback;
	const errors = validateDialogue(data).errors.join("\n");
	assert.match(errors, /2-3 grammarNotes/);
	assert.match(errors, /3-4 cloze blanks/);
	assert.match(errors, /must not include distractors/);
	assert.match(errors, /requires optionFeedback/);
});

test("A2 v2 checks multi-blank feedback, full cloze, distractors and grammar links", () => {
	const data = fixture("greetings-and-introductions-a2");
	data.metadata.a2ContentRulesVersion = 2;
	const cloze = data.tasks.at(-1);
	cloze.lines = cloze.lines.slice(0, 2);
	cloze.distractors = [];
	const errors = validateDialogue(data).errors.join("\n");
	assert.match(errors, /18-22 tasks/);
	assert.match(errors, /2-3 blanks/);
	assert.match(errors, /localized vi\/en feedback/);
	assert.match(errors, /must include all/);
	assert.match(errors, /5-7 cloze blanks/);
	assert.match(errors, /1-2 single-word distractors/);
	assert.match(errors, /at least two different task types/);
});

test("A1 v4 accepts a complete dialogue with only three blanks", () => {
	const data = fixture("greetings-and-introductions");
	data.metadata.a1ContentRulesVersion = 4;
	for (const task of data.tasks.filter(task => task.type === "multipleChoice")) {
		task.optionFeedback = task.options.map(() => "Phản hồi.");
		task.localized.optionFeedback = task.options.map(() => ({ vi: "Phản hồi.", en: "Feedback." }));
	}
	let count = 0;
	for (const line of data.tasks.at(-1).lines) {
		line.parts = line.parts.map(part => {
			if (typeof part === "string") return part;
			count += 1;
			return count <= 3 ? { ...part, id: String(count) } : part.blank;
		});
	}
	assert.deepEqual(validateDialogue(data, { requireLocalization: true }).errors, []);
});

test("A2 v2 accepts linked task types, feedback and a five-blank full review", () => {
	const data = fixture("greetings-and-introductions-a2");
	data.metadata.a2ContentRulesVersion = 2;
	for (const task of data.tasks.filter(task => task.type === "fillBlank")) {
		const matches = [...task.transcript.matchAll(/(?<![A-Za-z'’])[a-z]+(?![A-Za-z'’])/g)].slice(0, 2);
		assert.equal(matches.length, 2);
		const [a, b] = matches;
		task.answers = [a[0], b[0]];
		task.parts = [task.transcript.slice(0, a.index), task.transcript.slice(a.index + a[0].length, b.index), task.transcript.slice(b.index + b[0].length)];
		task.blankFeedback = ["Gợi ý một.", "Gợi ý hai."];
		task.localized.blankFeedback = { vi: [...task.blankFeedback], en: ["First hint.", "Second hint."] };
	}
	const source = data.dialogue.find(line => line.text === data.grammarNotes.at(-1).example);
	const choice = structuredClone(data.tasks.find(task => task.type === "multipleChoice"));
	Object.assign(choice, { dialogueLineId: source.id, transcript: source.text, speaker: source.speaker, scene: source.scene, audioUrl: source.audioUrl });
	choice.question = "Người nói cảm thấy thế nào?";
	choice.localized.question.vi = choice.question;
	data.tasks.splice(-1, 0, choice);
	data.tasks.forEach((task, index) => { task.id = index + 1; });
	let count = 0;
	const cloze = data.tasks.at(-1);
	cloze.distractors = ["perhaps"];
	for (const line of cloze.lines) {
		line.parts = line.parts.map(part => {
			if (typeof part === "string") return part;
			count += 1;
			return count <= 5 ? { ...part, id: String(count) } : part.blank;
		});
	}
	assert.deepEqual(validateDialogue(data, { requireLocalization: true }).errors, []);
});
