import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../../../app/_components/MultipleChoiceTask.jsx", import.meta.url), "utf8");

test("multiple choice keeps grading and submits the selected option once", () => {
	assert.match(source, /manual: true/);
	assert.match(source, /if \(autoAdvance\.isSubmitted\(\) \|\| review\) return/);
	assert.match(source, /selected === task\.answer/);
	assert.match(source, /autoAdvance\.complete\(\{ optionIndex: task\.options\.indexOf\(selected\) \}\)/);
	// A wrong pick is marked on that option, with a retry hint and the option's own feedback.
	assert.match(source, /const isWrongSelection = result === "wrong" && isSelected/);
	assert.match(source, /t\(feedbackState === "wrong" \? "wrongTryAgain" : "correct"\)[\s\S]*?\{optionFeedback && <p/);
});

test("success feedback includes explanation and guarded keyboard-accessible continuation", () => {
	assert.match(source, /onEnter: \(\) => actionRef\.current\?\.click\(\)/);
	// Success (and review) marks the right option, announced politely, with that option's feedback.
	assert.match(source, /\(result === "correct" \|\| review\) && option === task\.answer/);
	assert.match(source, /role="status"\s+aria-live="polite"[\s\S]*?t\(feedbackState === "wrong" \? "wrongTryAgain" : "correct"\)[\s\S]*?\{optionFeedback && <p/);
	assert.match(source, /result === "correct" \? \([\s\S]*?ref=\{actionRef\}[\s\S]*?onClick=\{\(\) => autoAdvance\.continue\(\)\}[\s\S]*?disabled=\{!autoAdvance\.canContinue\}[\s\S]*?t\("continue"\)/);
	for (const locale of ["en", "vi"]) {
		const messages = JSON.parse(readFileSync(new URL(`../../../messages/${locale}.json`, import.meta.url), "utf8")).DialogueFeature;
		assert.ok(messages.correct && messages.continue);
	}
});
