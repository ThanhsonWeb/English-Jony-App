import { fillBlankAnswersMatch, normalizeAnswer } from "../_utils/fillBlankAnswer.js";

// Share of the sentence's words the learner must say for the line to pass.
export const SPEAKING_PASS_RATIO = 0.8;

// Compares what the learner said (text from speech recognition) with the sentence they had to say.
// Every word of the sentence is marked as said or not, so the screen can colour it word by word.
export function scoreSpeaking(target, heard) {
	const tokens = String(target ?? "").split(/\s+/).filter(Boolean);
	const targetWords = tokens.map((token) => normalizeAnswer(token));
	const heardWords = normalizeAnswer(heard).split(" ").filter(Boolean);

	// Longest run of target words that also appear, in order, in what was heard.
	const rows = targetWords.length;
	const cols = heardWords.length;
	const table = Array.from({ length: rows + 1 }, () => new Array(cols + 1).fill(0));
	const same = (i, j) => targetWords[i] && fillBlankAnswersMatch(heardWords[j], targetWords[i]);
	for (let i = rows - 1; i >= 0; i -= 1) {
		for (let j = cols - 1; j >= 0; j -= 1) {
			table[i][j] = same(i, j) ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
		}
	}
	const said = new Array(rows).fill(false);
	for (let i = 0, j = 0; i < rows && j < cols;) {
		if (same(i, j)) { said[i] = true; i += 1; j += 1; }
		else if (table[i + 1][j] >= table[i][j + 1]) i += 1;
		else j += 1;
	}

	const words = tokens.map((word, index) => ({
		word,
		// A token with nothing to say (a dash, for example) is never held against the learner.
		ok: targetWords[index] ? said[index] : true,
		counted: Boolean(targetWords[index]),
	}));
	const counted = words.filter((item) => item.counted);
	const correct = counted.filter((item) => item.ok).length;
	const accuracy = counted.length ? correct / counted.length : 0;
	return {
		words: words.map(({ word, ok }) => ({ word, ok })),
		accuracy,
		passed: counted.length > 0 && accuracy >= SPEAKING_PASS_RATIO,
		heardAnything: heardWords.length > 0,
	};
}
