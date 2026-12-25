import assert from "node:assert/strict";
import test from "node:test";
import { getCharacterHeightScale, getCharacterHeightStyle } from "./characterHeight.mjs";

test("the teacher is taller than the students in the same scene", () => {
	const scene = ["Kakashi", "Sakura", "Naruto", "Sasuke"];
	assert.equal(getCharacterHeightScale("Kakashi", scene), 1);
	assert.ok(getCharacterHeightScale("Naruto", scene) < 0.95);
});

test("a scene with only kids is not shrunk", () => {
	assert.equal(getCharacterHeightScale("Sakura", ["Naruto", "Sakura", "Sasuke"]), 0.89 / 0.91);
});

test("unknown characters count as adults and get no inline style", () => {
	assert.equal(getCharacterHeightScale("Emma", ["Ben", "Emma"]), 1);
	assert.deepEqual(getCharacterHeightStyle("Emma", ["Ben", "Emma"]), {});
});
