import { test } from "node:test";
import assert from "node:assert/strict";
import { getWordStatus, isReviewDue, selectReviewWords } from "../../../app/_lib/vocabulary.mjs";
const now = new Date("2026-09-20T12:00:00Z");
const words = [
	{
		_id: "new",
		english: "new",
		vietnamese: "moi",
		reviewCount: 0,
		nextReview: "2026-09-19",
	},
	{
		_id: "learning",
		english: "learning",
		vietnamese: "hoc",
		reviewCount: 2,
		nextReview: "2026-09-25",
	},
	{
		_id: "due",
		english: "due",
		vietnamese: "on",
		reviewCount: 2,
		nextReview: "2026-09-19",
	},
	{
		_id: "mastered",
		english: "mastered",
		vietnamese: "nho",
		reviewCount: 5,
		status: true,
		nextReview: "2026-09-25",
	},
];
test("statuses preserve new/due rules and use the existing learned flag", () => {
	assert.deepEqual(
		words.map((word) => getWordStatus(word, now)),
		["new", "learning", "review", "mastered"],
	);
	assert.equal(
		getWordStatus({ ...words[3], nextReview: "2026-09-19" }, now),
		"review",
	);
});

test("forgotten words keep review history, become Due exactly at retry time, and do not inflate New counts", () => {
	const forgotten = {
		_id: "forgotten", english: "forgotten", vietnamese: "quen", learningLevel: 0,
		reviewCount: 0, status: false, lastReviewedAt: "2026-09-20T11:00:00Z", nextReview: now.toISOString(),
	};
	const justBefore = new Date(now.getTime() - 1);
	assert.equal(getWordStatus(forgotten, justBefore), "learning");
	assert.equal(isReviewDue(forgotten, justBefore), false);
	assert.equal(getWordStatus(forgotten, now), "review");
	assert.equal(isReviewDue(forgotten, now), true);
	const vocabulary = [...words, forgotten];
	const counts = Object.fromEntries(["new", "learning", "review", "mastered"].map(status => [status, vocabulary.filter(word => getWordStatus(word, now) === status).length]));
	assert.deepEqual(counts, { new: 1, learning: 1, review: 2, mastered: 1 });
	// New words are due too, after words that were already reviewed.
	assert.deepEqual(selectReviewWords(vocabulary, { global: true, dueOnly: true, now }).map(word => word._id), ["due", "forgotten", "new"]);
	assert.deepEqual(selectReviewWords(vocabulary, { global: true, now }).map(word => word._id), ["due", "forgotten", "learning", "new"]);
	assert.deepEqual(selectReviewWords(vocabulary, { dueOnly: true, now }).map(word => word._id), ["due", "forgotten", "new"]);
});

test("legacy Again retry schedules remain reviewable without a database migration", () => {
	const legacy = {
		_id: "legacy", english: "again", vietnamese: "lai", reviewCount: 0, learningLevel: 0, status: false,
		createdAt: "2026-09-20T10:00:00Z", nextReview: now.toISOString(),
	};
	assert.equal(getWordStatus(legacy, new Date(now.getTime() - 1)), "learning");
	assert.equal(isReviewDue(legacy, now), true);
	assert.equal(getWordStatus({ ...legacy, createdAt: "2026-09-20T11:00:00Z" }, now), "review");
	assert.equal(selectReviewWords([legacy], { global: true, dueOnly: true, now }).length, 1);
});

test("never-reviewed words stay New and are always Due; malformed history of reviewed words is not Due", () => {
	const fresh = {
		english: "fresh", vietnamese: "moi", reviewCount: 0, learningLevel: 0, status: false,
		createdAt: "2026-09-19T10:00:00Z", nextReview: "2026-09-19T10:00:00.005Z",
	};
	for (const candidate of [fresh, { ...fresh, nextReview: fresh.createdAt }, { ...fresh, createdAt: undefined },
		{ ...fresh, createdAt: "invalid" }, { ...fresh, lastReviewedAt: "invalid", nextReview: now.toISOString() },
		{ ...fresh, lastReviewedAt: null, nextReview: now.toISOString() }]) {
		assert.equal(getWordStatus(candidate, now), "new");
		assert.equal(isReviewDue(candidate, now), true);
		assert.equal(selectReviewWords([candidate], { global: true, dueOnly: true, now }).length, 1);
	}
	assert.equal(isReviewDue({ ...fresh, lastReviewedAt: "2026-09-19", nextReview: "invalid" }, now), false);
});
test("global queue spans topics, prioritizes due then learning and leaves input unchanged", () => {
	assert.deepEqual(
		selectReviewWords(words, { global: true, now }).map((word) => word._id),
		["due", "learning", "new"],
	);
	assert.equal(words[0]._id, "new");
	assert.deepEqual(
		selectReviewWords(words, { now }).map((word) => word._id),
		["due", "new"],
	);
});

test("due sessions use due learned words then new words; review-all keeps the full 85-word queue", () => {
	const due = Array.from({ length: 37 }, (_, index) => ({
		_id: `due-${index}`,
		english: `due ${index}`,
		vietnamese: `on ${index}`,
		reviewCount: 1,
		nextReview: index === 0 ? now.toISOString() : "2026-09-19T12:00:00Z",
	}));
	const later = Array.from({ length: 47 }, (_, index) => ({
		_id: `later-${index}`,
		english: `later ${index}`,
		vietnamese: `sau ${index}`,
		reviewCount: 1,
		nextReview: "2026-09-21T13:00:00Z", // tomorrow in Vietnam
	}));
	const newWord = {
		_id: "new-word", english: "new word", vietnamese: "tu moi",
		reviewCount: 0, nextReview: "2026-09-19T12:00:00Z",
	};
	const vocabulary = [newWord, ...later, ...due];
	for (const mode of ["flashcard", "quiz", "write"]) {
		const dueSession = selectReviewWords(vocabulary, { global: true, dueOnly: true, now });
		const allSession = selectReviewWords(vocabulary, { global: true, now });
		assert.equal(dueSession.length, 38, `${mode} due progress is 1 / 38`);
		assert.ok(dueSession.slice(0, 37).every((word) => word._id.startsWith("due-")));
		assert.equal(dueSession[37]._id, "new-word");
		assert.equal(allSession.length, 85, `${mode} review-all progress is 1 / 85`);
		assert.equal(allSession[0]._id, "due-0");
	}
	assert.equal(selectReviewWords(vocabulary, { dueOnly: true, now }).length, 38);
	assert.equal(selectReviewWords(vocabulary, { now }).length, 38);
});

test("reviewed words are due for the whole Vietnam day they are scheduled for", () => {
	// now = 19:00 on 20 Sep in Vietnam (UTC+7).
	const word = { english: "day", vietnamese: "ngay", reviewCount: 1, learningLevel: 2, lastReviewedAt: "2026-09-17T12:00:00Z" };
	assert.equal(isReviewDue({ ...word, nextReview: "2026-09-20T16:59:59Z" }, now), true, "23:59 today");
	assert.equal(isReviewDue({ ...word, nextReview: "2026-09-20T13:00:00Z" }, now), true, "later this evening");
	assert.equal(isReviewDue({ ...word, nextReview: "2026-09-20T17:00:00Z" }, now), false, "00:00 tomorrow");
	assert.equal(isReviewDue({ ...word, nextReview: "2026-09-20T17:00:00Z" }, new Date("2026-09-20T17:00:00Z")), true, "from midnight");
	assert.equal(getWordStatus({ ...word, nextReview: "2026-09-20T13:00:00Z" }, now), "review");
});

test("a just-forgotten word still waits its exact hour, even on the same day", () => {
	const forgotten = { english: "hour", vietnamese: "gio", reviewCount: 0, learningLevel: 0,
		lastReviewedAt: "2026-09-20T11:30:00Z", nextReview: "2026-09-20T12:30:00Z" };
	assert.equal(isReviewDue(forgotten, now), false);
	assert.equal(isReviewDue(forgotten, new Date("2026-09-20T12:30:00Z")), true);
});

test("the Due filter matches every due word, New stays exclusive", async () => {
	const { matchesWordStatus } = await import("../../../app/_lib/vocabulary.mjs");
	assert.deepEqual(words.filter(word => matchesWordStatus(word, "review", now)).map(word => word._id), ["new", "due"]);
	assert.deepEqual(words.filter(word => matchesWordStatus(word, "new", now)).map(word => word._id), ["new"]);
	assert.equal(words.filter(word => matchesWordStatus(word, "all", now)).length, words.length);
});
