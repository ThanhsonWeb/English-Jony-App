import assert from "node:assert/strict";
import test from "node:test";
import phrases from "./phrases.json" with { type: "json" };
import studyJony from "./dictionary-studyjony.json" with { type: "json" };
import { lookupLearnerWord, lookupWord, suggestWords } from "./lookupWord.js";

test("learner lookup order: phrases, then StudyJony, then the 5,000 words", () => {
	assert.equal(lookupLearnerWord("how are you").source, "phrase");
	assert.equal(lookupLearnerWord("Hungry").source, "studyjony");
	assert.ok(lookupLearnerWord("hungry").example);
	assert.equal(lookupLearnerWord("listen").source, "word");
	assert.equal(lookupLearnerWord("constructor"), null);
	// Subtitle lookup is unchanged.
	assert.equal(lookupWord("hungry"), null);
});

test("every StudyJony entry is complete and not shadowed by a phrase", () => {
	for (const [word, entry] of Object.entries(studyJony)) {
		assert.ok(entry.primaryMeaning && entry.pron[0] && entry.example, word);
		assert.ok(!Object.hasOwn(phrases, word), word);
	}
});

test("suggestions include StudyJony words", () => {
	for (const word of ["hungry", "you"]) assert.equal(suggestWords(word)[0].word, word);
});

test("word class: multi-word entries are phrases, quiet and near use learner classes", async () => {
  const { partsOfSpeech } = await import("./lookupWord.js");
  for (const text of ["almost done", "good morning", "fire pit"]) assert.deepEqual(partsOfSpeech(text), ["phrase"]);
  assert.equal(partsOfSpeech("quiet")[0], "adj");
  assert.equal(partsOfSpeech("near")[0], "prep");
});

test("StudyJony meanings never repeat the primary meaning", async () => {
  const { readFile } = await import("node:fs/promises");
  const entries = JSON.parse(await readFile(new URL("./dictionary-studyjony.json", import.meta.url), "utf8"));
  for (const [word, entry] of Object.entries(entries)) {
    assert.ok(!entry.meanings.includes(entry.primaryMeaning), word);
  }
});
