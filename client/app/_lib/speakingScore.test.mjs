import assert from "node:assert/strict";
import test from "node:test";
import { scoreSpeaking } from "./speakingScore.mjs";

test("a sentence said exactly passes, whatever the capitals or punctuation", () => {
	const result = scoreSpeaking("Good morning. We're checking in for Chicago.", "good morning we're checking in for chicago");
	assert.equal(result.passed, true);
	assert.equal(result.accuracy, 1);
	assert.ok(result.words.every((item) => item.ok));
});

test("one wrong word is marked and a long sentence can still pass", () => {
	const result = scoreSpeaking("I'd like to check in this bag, please.", "I'd like to check in the bag please");
	assert.deepEqual(result.words.filter((item) => !item.ok).map((item) => item.word), ["this"]);
	assert.equal(result.passed, true);
});

test("passing needs about 80% of the words, and a short sentence with a wrong word can fail", () => {
	const five = scoreSpeaking("Where is my school bag?", "where is my school back");
	assert.deepEqual(five.words.map((item) => item.ok), [true, true, true, true, false]);
	assert.equal(five.accuracy, 0.8);
	assert.equal(five.passed, true);
	assert.equal(scoreSpeaking("Passports, please.", "passport please").passed, false);
});

test("a missing word does not shift the colours of the words after it", () => {
	const result = scoreSpeaking("Can I see your passport please", "can I see passport please");
	assert.deepEqual(result.words.map((item) => item.ok), [true, true, true, false, true, true]);
});

test("numbers match whether they are said as words or digits", () => {
	assert.equal(scoreSpeaking("I have two bags.", "I have 2 bags").passed, true);
});

test("times, prices and numbers count whether the transcript writes them in digits or words", () => {
	for (const [target, heard] of [
		["The flight leaves at ten forty-five.", "The flight leaves at 10:45."],
		["Thanks a lot. Twenty-two dollars.", "Thanks a lot. $22."],
		["Gate forty-eight is that way.", "Gate 48 is that way."],
		["It's at nine o'clock.", "It's at 9:00."],
		["Boarding starts at 9:05 a.m.", "boarding starts at nine oh five am"],
		["It costs one thousand two hundred dollars.", "It costs $1,200."],
		["Your seat is twenty-one A.", "Your seat is 21A."],
		["It's on the second floor.", "It's on the 2nd floor."],
	]) {
		const result = scoreSpeaking(target, heard);
		assert.equal(result.accuracy, 1, `${target} / ${heard}`);
	}
});

test("a time is two numbers, not their sum", () => {
	assert.equal(scoreSpeaking("ten forty-five", "55").passed, false);
	assert.equal(scoreSpeaking("ten forty-five", "10 45").passed, true);
});

test("short and long forms count as the same words", () => {
	for (const [target, heard] of [["I'm from Vietnam.", "I am from Vietnam."], ["I am from Vietnam.", "I'm from Vietnam."], ["Don't worry.", "do not worry"], ["OK, thank you.", "Okay, thank you."], ["I can't find it.", "I cant find it"]]) {
		assert.equal(scoreSpeaking(target, heard).accuracy, 1, `${target} / ${heard}`);
	}
	// "Anna's" is not "Anna is".
	assert.equal(scoreSpeaking("Anna's bag", "Anna is bag").passed, false);
});

test("silence or nothing recognised fails and says nothing was heard", () => {
	const result = scoreSpeaking("Good morning.", "");
	assert.equal(result.passed, false);
	assert.equal(result.heardAnything, false);
	assert.ok(result.words.every((item) => !item.ok));
});

test("extra words before or after do not break a correct sentence", () => {
	assert.equal(scoreSpeaking("Passports, please.", "uh passports please thanks").passed, true);
});
