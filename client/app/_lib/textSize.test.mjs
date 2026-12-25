import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_TEXT_SIZE, TEXT_SIZE_PERCENT, TEXT_SIZE_VALUES, applyTextSize, normalizeTextSize, textSizeScript } from "./textSize.mjs";

test("unknown values fall back to the default size", () => {
	assert.equal(normalizeTextSize("huge"), DEFAULT_TEXT_SIZE);
	assert.equal(normalizeTextSize(null), DEFAULT_TEXT_SIZE);
	assert.equal(normalizeTextSize("large"), "large");
});

test("the inline copy of the percentages matches the exported table", () => {
	for (const size of TEXT_SIZE_VALUES) {
		const root = { dataset: {}, style: {} };
		globalThis.document = { documentElement: root };
		applyTextSize(size);
		assert.equal(root.dataset.textSize, size);
		assert.equal(root.style.fontSize, TEXT_SIZE_PERCENT[size] === 100 ? "" : `${TEXT_SIZE_PERCENT[size]}%`);
	}
	delete globalThis.document;
});

test("the first-paint script is valid JavaScript", () => {
	assert.doesNotThrow(() => new Function(textSizeScript));
});
