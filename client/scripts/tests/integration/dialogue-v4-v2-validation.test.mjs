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
		const prompt = buildDialoguePrompt({ ...config, ...config.dialogues[0], ...(config.level === "a2" ? { a2ContentRulesVersion: 2 } : {}) });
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
	assert.match(errors, /12-16 dialogue lines/);
	assert.match(errors, /2-3 blanks/);
	assert.match(errors, /localized vi\/en feedback/);
	assert.match(errors, /must include all/);
	assert.match(errors, /5-7 cloze blanks/);
	assert.match(errors, /1-2 single-word distractors/);
	assert.match(errors, /at least two practice tasks/);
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
	upgradeNotes(data);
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
	upgradeNotes(data);
	assert.deepEqual(validateDialogue(data, { requireLocalization: true }).errors, []);
});

function upgradeNotes(data) {
 for (const note of data.grammarNotes) {
  note.explanation = "Dùng "+String.fromCharCode(96)+"can"+String.fromCharCode(96)+" để nói về khả năng thực hiện một việc. Sau từ này, dùng động từ ở dạng nguyên mẫu.";
  note.localized.explanation = {vi: note.explanation, en: "Use "+String.fromCharCode(96)+"can"+String.fromCharCode(96)+" to describe the ability to do something. Follow it with the base form of a verb."};
  note.extraExample = "I can cook dinner for my family.";
  note.localized.extraExample = {en:note.extraExample,vi:"Tôi có thể nấu bữa tối cho gia đình."};
 }
 if (data.metadata.a2ContentRulesVersion !== 2) return;
 while (data.dialogue.length < 12) {
  const line = structuredClone(data.dialogue.at(-1));
  line.id=data.dialogue.length+1;
  const number=data.dialogue.filter(x=>x.speaker===line.speaker).length+1;
  line.audioUrl=line.audioUrl.replace(/-[0-9]+.mp3$/, '-'+String(number).padStart(2,'0')+'.mp3');
  line.text="We can practice together again after our English class.";
  data.dialogue.push(line);
  data.tasks.at(-1).lines.push({dialogueLineId:line.id,speaker:line.speaker,parts:[line.text]});
 }
 while(data.tasks.filter(t=>t.type==='multipleChoice').length<9){
  const choice=structuredClone(data.tasks.find(t=>t.type==='multipleChoice'));
  choice.question="Which response fits situation "+data.tasks.length+"?";
  choice.localized.question={vi:choice.question,en:choice.question};
  data.tasks.splice(-1,0,choice);
 }
 const choices=data.tasks.filter(t=>t.type==='multipleChoice');
 choices.forEach((task,i)=>{task.quizType=['comprehension','comprehension','comprehension','intent','intent','response','response','grammar','grammar'][i];});
 choices.forEach((task,i)=>{
  const from=task.options.indexOf(task.answer),to=i%4;
  for(const list of [task.options,task.optionFeedback,task.localized.options,task.localized.optionFeedback]) if(Array.isArray(list)) [list[from],list[to]]=[list[to],list[from]];
 });
 for(let i=0;i<2;i++) {
  const line=data.dialogue.find(item=>item.text===data.grammarNotes[i].example);
  Object.assign(choices[choices.length-1-i], {dialogueLineId:line.id,transcript:line.text,speaker:line.speaker,scene:line.scene,audioUrl:line.audioUrl,showGrammarBeforeQuestion:true});
 }
 data.tasks.forEach((t,i)=>t.id=i+1);
}

test("new note quality rejects transcript reuse, missing translations and shallow explanations", () => {
	const data = fixture("greetings-and-introductions");
	data.metadata.a1ContentRulesVersion = 4;
	upgradeNotes(data);
	const note = data.grammarNotes[0];
	note.extraExample = data.dialogue[0].text;
	note.localized.extraExample.en = note.extraExample;
	delete note.localized.extraExample.vi;
	note.explanation = "Too short.";
	note.category = "unknown";
	const errors = validateDialogue(data).errors.join("\n");
	assert.match(errors, /new English example/);
	assert.match(errors, /extraExample.vi/);
	assert.match(errors, /two sentences/);
	assert.match(errors, /invalid category/);
});

test("A2 v2 rejects arrangeWords, too few practices, long lines and unsuitable average", () => {
	const data = fixture("greetings-and-introductions-a2");
	data.metadata.a2ContentRulesVersion = 2;
	data.tasks = [{ id: 1, type: "arrangeWords" }];
	data.dialogue[0].text = Array(17).fill("word").join(" ");
	for (const line of data.dialogue.slice(1)) line.text = "Hello.";
	const errors = validateDialogue(data).errors.join("\n");
	assert.match(errors, /unsupported type "arrangeWords"/);
	assert.match(errors, /at least 5 fillBlank/);
	assert.match(errors, /at most 15 words/);
	assert.match(errors, /average of 8-11/);
	assert.match(errors, /21-24 tasks/);
	assert.match(errors, /9-10 multipleChoice/);
	assert.match(errors, /showGrammarBeforeQuestion/);
});
