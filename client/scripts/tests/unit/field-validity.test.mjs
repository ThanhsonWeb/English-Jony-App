import assert from "node:assert/strict";
import { test } from "node:test";
import { localizedValidityProps, validityMessageKey } from "../../../app/_lib/fieldValidity.mjs";

const t = key => `vi:${key}`;
const input = validity => {
	const target = { validity, message: "", setCustomValidity(text) { this.message = text; } };
	return { currentTarget: target };
};

test("browser validity states map to localized message keys", () => {
	assert.equal(validityMessageKey({ valueMissing: true }), "fieldRequired");
	assert.equal(validityMessageKey({ typeMismatch: true }), "validEmail");
	assert.equal(validityMessageKey({ tooShort: true }), "passwordLength");
	assert.equal(validityMessageKey({}), null);
});

test("vi replaces the browser message and clears it on input", () => {
	const props = localizedValidityProps(t, "vi");
	const event = input({ valueMissing: true });
	props.onInvalid(event);
	assert.equal(event.currentTarget.message, "vi:fieldRequired");
	props.onInput(event);
	assert.equal(event.currentTarget.message, "");
});

test("en keeps the browser's own validation messages", () => {
	assert.deepEqual(localizedValidityProps(t, "en"), {});
});
