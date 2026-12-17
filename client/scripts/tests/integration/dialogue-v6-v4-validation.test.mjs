import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { validateDialogue } from "../../validate-dialogue.mjs";
import { buildDialoguePrompt } from "../../prompts/dialogue-generator.mjs";
import { buildGeneratedDialogueTasks } from "../../../app/[locale]/(main)/dialogue/_data/helpers/buildDialogue.js";
import a1Config from "../../config/dialogues/coffee-shop-v6.mjs";
import a2Config from "../../config/dialogues/coffee-shop-a2-v4.mjs";

const dataDir = "../../../app/[locale]/(main)/dialogue/_data/dialogues/";
const load = (course) => JSON.parse(fs.readFileSync(new URL(`${dataDir}${course}/ordering-a-coffee.json`, import.meta.url), "utf8"));
const a1 = () => load("coffee-shop-v6");
const a2 = () => load("coffee-shop-a2-v4");
const errorsOf = (draft) => validateDialogue(draft, { requireLocalization: true }).errors.join("\n");
const renumber = (draft) => draft.tasks.forEach((task, index) => { task.id = index + 1; });

test("v6/v4 test lessons pass", () => {
	assert.deepEqual(validateDialogue(a1(), { requireLocalization: true }).errors, []);
	assert.deepEqual(validateDialogue(a2(), { requireLocalization: true }).errors, []);
});

test("v6/v4 useful words carry a Vietnamese translation of the example", () => {
	for (const draft of [a1(), a2()]) {
		delete draft.usefulWords[0].exampleVietnamese;
		assert.match(errorsOf(draft), /Useful word 1: A[12] v[64] needs exampleVietnamese/);
	}
	const copied = a1();
	copied.usefulWords[0].exampleVietnamese = copied.usefulWords[0].example;
	assert.match(errorsOf(copied), /needs exampleVietnamese/);
	assert.match(buildDialoguePrompt({ ...a1Config, ...a1Config.dialogues[0] }), /"exampleVietnamese": ""/);
});

test("v6/v4 useful word examples come from the dialogue and contain the word", () => {
	for (const draft of [a1(), a2()]) {
		draft.usefulWords[0].example = "A sentence that is nowhere in this dialogue.";
		assert.match(errorsOf(draft), /Useful word 1: A[12] v[64] example must come from the dialogue/);
	}
	const missingWord = a1();
	missingWord.usefulWords[0].word = "lemonade";
	missingWord.usefulWords[0].example = missingWord.dialogue[0].text;
	assert.match(errorsOf(missingWord), /example must contain "lemonade"/);
});

test("arrangeWords stays rejected before v6/v4", () => {
	const draft = a1();
	draft.metadata.a1ContentRulesVersion = 5;
	assert.match(errorsOf(draft), /unsupported type "arrangeWords"/);
});

test("A1 v6 stays at 10-12 dialogue lines", () => {
	const draft = a1();
	draft.dialogue.push({ ...draft.dialogue[0], id: 13, audioUrl: draft.dialogue[0].audioUrl.replace("ben-01", "ben-05") });
	assert.match(errorsOf(draft), /A1 v6 requires 10-12 dialogue lines; found 13/);
});

test("v6/v4 prompts ask for a coherence check", () => {
	assert.match(buildDialoguePrompt({ ...a1Config, ...a1Config.dialogues[0] }), /Write 10-12 dialogue lines/);
	assert.match(buildDialoguePrompt({ ...a2Config, ...a2Config.dialogues[0] }), /Every line must answer or follow from the line before it/);
});

test("v6 enforces task counts per type", () => {
	const draft = a1();
	draft.tasks = draft.tasks.filter((task) => task.type !== "arrangeWords");
	renumber(draft);
	assert.match(errorsOf(draft), /A1 v6 requires 3-4 arrangeWords tasks; found 0/);
});

test("arrangeWords must use a short line, shuffled tiles and no fillBlank line", () => {
	const draft = a1();
	const task = draft.tasks.find((item) => item.type === "arrangeWords");
	const fillBlankLine = draft.dialogue[0];
	fillBlankLine.text = "It's so hot today. Let's get a cold drink right now.";
	Object.assign(task, { dialogueLineId: 1, speaker: fillBlankLine.speaker, transcript: fillBlankLine.text, audioUrl: fillBlankLine.audioUrl, answer: fillBlankLine.text, words: fillBlankLine.text.split(" ") });
	const errors = errorsOf(draft);
	assert.match(errors, /4-8 words for mobile; found 11/);
	assert.match(errors, /at most 8 word tiles/);
	assert.match(errors, /tiles must be shuffled/);
	assert.match(errors, /arrangeWords and fillBlank must practice different lines/);
});

test("Fill Blank never hides apostrophes in v6 and v4", () => {
	for (const draft of [a1(), a2()]) {
		const task = draft.tasks.find((item) => item.type === "fillBlank");
		task.answers[0] = "Let's";
		assert.match(errorsOf(draft), /apostrophe/);
	}
});

test("Emma and Ben never say tôi or mix bạn and cậu", () => {
	const draft = a1();
	draft.dialogue[1].translation = "Ý hay đó. Hôm nay bạn muốn uống gì?";
	draft.dialogue[3].translation = "Cho tôi hai ly cà phê đá nhé.";
	const errors = errorsOf(draft);
	assert.match(errors, /never say "tôi"/);
	assert.match(errors, /must not mix "bạn" and "cậu"/);
	const friendNoun = a1();
	friendNoun.dialogue[1].translation = "Ý hay đó. Cậu muốn rủ thêm bạn bè không?";
	assert.doesNotMatch(errorsOf(friendNoun), /mix "bạn" and "cậu"/);
});

test("boilerplate feedback is rejected", () => {
	const draft = a1();
	draft.tasks.find((item) => item.type === "multipleChoice").localized.optionFeedback[1].en = "This fits the situation.";
	assert.match(errorsOf(draft), /boilerplate "this fits the situation"/);
});

test("A2 v4 needs connectors, A2 forms and no A1 metadata", () => {
	const draft = a2();
	draft.metadata.a1ContentRulesVersion = 5;
	for (const line of draft.dialogue) line.text = line.text.replace(/\b(?:because|so|but|when|if)\b/giu, "and");
	const errors = errorsOf(draft);
	assert.match(errors, /must not carry metadata.a1ContentRulesVersion/);
	assert.match(errors, /at least 3 lines with because\/so\/when\/but\/if/);
});

test("A1 v6 allows I'll and warns about stiff full forms", () => {
	const draft = a1();
	assert.equal(draft.metadata.teachesContractions.length, 0);
	draft.dialogue[3].text = "It is hot today. I want iced coffee.";
	const result = validateDialogue(draft);
	assert.ok(result.warnings.some((warning) => /"It is" may sound stiff/.test(warning)));
	assert.doesNotMatch(result.errors.join("\n"), /harder A1 contraction/);
});

test("v6/v4 prompts include the character bible; only A1 v6 has arrangeWords rules", () => {
	for (const config of [a1Config, a2Config]) {
		const prompt = buildDialoguePrompt({ ...config, ...config.dialogues[0] });
		assert.match(prompt, /CHARACTER BIBLE/);
		assert.match(prompt, /Đà Nẵng/);
		if (config === a1Config) assert.match(prompt, /arrangeWords: choose short dialogue lines of 4-8 words/);
		else assert.match(prompt, /A2 v4 has no arrangeWords tasks/);
		assert.doesNotMatch(prompt, /Chưa thống nhất/);
	}
});

test("tasks on one line run fillBlank, arrangeWords, then multipleChoice", () => {
	const draft = a1();
	const line = draft.dialogue[7];
	const order = buildGeneratedDialogueTasks(draft, {}).filter((task) => task.audioUrl === line.audioUrl).map((task) => task.type);
	assert.deepEqual(order, ["arrangeWords", "multipleChoice"]);
	const mixed = structuredClone(draft);
	mixed.tasks.reverse();
	const types = buildGeneratedDialogueTasks(mixed, {}).filter((task) => task.audioUrl === line.audioUrl).map((task) => task.type);
	assert.deepEqual(types, ["arrangeWords", "multipleChoice"]);
});

test("A2 v4 has no arrangeWords: it asks for more fillBlank and multipleChoice", () => {
	const draft = a2();
	assert.equal(draft.tasks.some((task) => task.type === "arrangeWords"), false);
	draft.tasks.splice(1, 0, { ...structuredClone(draft.tasks.find((task) => task.type === "fillBlank")), type: "arrangeWords" });
	renumber(draft);
	assert.match(errorsOf(draft), /A2 v4 requires 0-0 arrangeWords tasks/);
});

test("A2 v4 final review hides 8-10 words and has no distractors", () => {
	const draft = a2();
	const cloze = draft.tasks.at(-1);
	const blanks = cloze.lines.flatMap((line) => line.parts.filter((part) => part && typeof part === "object"));
	assert.ok(blanks.length >= 8 && blanks.length <= 10);
	assert.equal(Object.hasOwn(cloze, "distractors"), false);
	cloze.distractors = ["yesterday"];
	assert.match(errorsOf(draft), /A2 v4 must not include distractors/);
});
