import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { structureRules } from "./prompts/dialogue-rules.mjs";

const supportedTaskTypes = new Set([
	"fillBlank",
	"multipleChoice",
	"dialogueCloze",
]);

// arrangeWords is introduced with A1 v6 / A2 v4 only.
const v6V4TaskTypes = new Set([...supportedTaskTypes, "arrangeWords"]);

const mainCharacters = new Set(["emma", "ben"]);
const vietnameseWord = (word) => new RegExp(`(?<![\\p{L}])${word}(?![\\p{L}])`, "iu");
// "bạn" as a noun (friend) is not a form of address.
const bạnNounPattern = /(?<![\p{L}])(?:bạn bè|kết bạn|bạn mới|người bạn|bạn thân|những bạn|các bạn|bạn của)(?![\p{L}])/giu;

function validateCharacterVoice(dialogueLines, errors) {
	let usesBạn = false;
	let usesCậu = false;
	for (const [index, line] of dialogueLines.entries()) {
		if (!mainCharacters.has(String(line.speaker || "").toLowerCase())) continue;
		const translation = String(line.translation || "");
		if (vietnameseWord("tôi").test(translation)) errors.push(`Dialogue line ${index + 1}: Emma and Ben never say "tôi"; use "mình" (see docs/character-bible.md).`);
		const address = translation.replace(bạnNounPattern, " ");
		if (vietnameseWord("bạn").test(address)) usesBạn = true;
		if (vietnameseWord("cậu").test(address)) usesCậu = true;
	}
	if (usesBạn && usesCậu) errors.push('Emma and Ben must not mix "bạn" and "cậu" in one lesson (see docs/character-bible.md).');
}

function collectFeedbackStrings(task) {
	const values = [task.explanation, task.localized?.explanation?.vi, task.localized?.explanation?.en];
	for (const list of [task.optionFeedback, task.blankFeedback, task.localized?.blankFeedback?.vi, task.localized?.blankFeedback?.en]) {
		if (Array.isArray(list)) values.push(...list);
	}
	if (Array.isArray(task.localized?.optionFeedback)) {
		for (const item of task.localized.optionFeedback) values.push(item?.vi, item?.en);
	}
	return values.filter(value => typeof value === "string");
}

function validateFeedbackQuality(data, errors) {
	for (const [index, task] of (Array.isArray(data?.tasks) ? data.tasks : []).entries()) {
		for (const value of collectFeedbackStrings(task)) {
			const pattern = structureRules.boilerplateFeedbackPatterns.find(item => value.toLowerCase().includes(item));
			if (pattern) {
				errors.push(`Task ${task.id ?? index + 1}: feedback uses boilerplate "${pattern}"; explain this specific word or choice.`);
				break;
			}
		}
	}
}

function findA2GrammarForms(text) {
	const checks = {
		"past simple": /\b(?:was|were|did|went|had|got|came|saw|made|took|said|bought|ate|met|found|left|told|thought|felt)\b|\b(?!(?:need|feed|speed|seed|red|bed|shed|bleed|indeed)\b)\w+ed\b/iu,
		will: /\b(?:will|won't|\w+['’]ll)\b/iu,
		comparative: /\b(?:\w+er than|more \w+ than|less \w+ than|better than|worse than|the most \w+|the \w+est)\b/iu,
		should: /\bshould(?:n['’]t)?\b/iu,
		"have to": /\b(?:have|has|had) to\b/iu,
		could: /\bcould(?:n['’]t)?\b/iu,
	};
	return Object.entries(checks).filter(([, pattern]) => pattern.test(String(text || ""))).map(([name]) => name);
}

const practicePriorityRanges = Object.freeze({
	simple: { min: 1, max: 1 },
	important: { min: 2, max: 2 },
	veryImportant: { min: 2, max: 3 },
});

const a1V3PracticePriorityRanges = Object.freeze({
	simple: structureRules.a1V3FillBlankTasksPerLine,
	important: structureRules.a1V3FillBlankTasksPerLine,
	veryImportant: structureRules.a1V3FillBlankTasksPerLine,
});

function isPresent(value) {
	return typeof value === "string" ? value.trim().length > 0 : value != null;
}

function validateLocalizedPair(value, label, errors) {
	for (const locale of ["vi", "en"]) {
		if (typeof value?.[locale] !== "string" || !value[locale].trim()) {
			errors.push(`Missing localized ${label}.${locale}`);
		}
	}
}

function validateLocalization(data, errors) {
	const metadata = data?.metadata;
	if (!Number.isInteger(metadata?.localizationVersion) || metadata.localizationVersion < 1) {
		errors.push("Missing metadata.localizationVersion (expected 1 or higher).");
	}
	for (const field of ["courseTitle", "courseDescription", "title", "description"]) {
		validateLocalizedPair(metadata?.localized?.[field], field, errors);
	}
	if (typeof metadata?.title === "string" && metadata.localized?.title?.vi !== metadata.title) {
		errors.push("Localized title.vi must match metadata.title.");
	}
	if (typeof metadata?.situation === "string" && metadata.localized?.description?.vi !== metadata.situation) {
		errors.push("Localized description.vi must match metadata.situation.");
	}
	for (const [index, task] of (Array.isArray(data?.tasks) ? data.tasks : []).entries()) {
		const label = `Task ${task.id ?? index + 1}`;
		for (const field of ["title", "instruction"]) {
			validateLocalizedPair(task.localized?.[field], `${label} ${field}`, errors);
			if (typeof task[field] === "string" && task.localized?.[field]?.vi !== task[field]) {
				errors.push(`${label}: localized ${field}.vi must match ${field}.`);
			}
		}
		if (task.type === "multipleChoice") {
			validateLocalizedPair(task.localized?.question, `${label} question`, errors);
			if (task.localized?.question?.vi !== task.question) {
				errors.push(`${label}: localized question.vi must match question.`);
			}
			if (!Array.isArray(task.localized?.options) || task.localized.options.length !== task.options?.length) {
				errors.push(`${label}: localized options must match the number of options.`);
			}
			for (const [optionIndex, option] of (Array.isArray(task.options) ? task.options : []).entries()) {
				const localizedOption = task.localized?.options?.[optionIndex];
				validateLocalizedPair(localizedOption, `${label} options[${optionIndex}]`, errors);
				const sourceLocale = task.optionSourceLocale === "en" ? "en" : "vi";
				if (localizedOption?.[sourceLocale] !== option) {
					errors.push(`${label}: localized options[${optionIndex}].${sourceLocale} must match options[${optionIndex}].`);
				}
			}
		}
		if (typeof task.explanation === "string" && task.explanation.trim()) {
			validateLocalizedPair(task.localized?.explanation, `${label} explanation`, errors);
			if (task.localized?.explanation?.vi !== task.explanation) {
				errors.push(`${label}: localized explanation.vi must match explanation.`);
			}
		}
		for (const field of ["completionMessage", "resultMessage"]) {
			if (field in task) validateLocalizedPair(task.localized?.[field], `${label} ${field}`, errors);
		}
	}
	for (const [index, note] of (Array.isArray(data?.grammarNotes) ? data.grammarNotes : []).entries()) {
		for (const field of ["title", "explanation"]) {
			validateLocalizedPair(note.localized?.[field], `Grammar note ${index + 1} ${field}`, errors);
			if (typeof note[field] === "string" && note.localized?.[field]?.vi !== note[field]) {
				errors.push(`Grammar note ${index + 1}: localized ${field}.vi must match ${field}.`);
			}
		}
	}
}

function normalizeText(value) {
	return String(value || "")
		.toLowerCase()
		.replace(/[’‘]/g, "'")
		.replace(/[^a-z0-9' ]/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

function normalizeProperName(value) {
	return String(value || "")
		.toLocaleLowerCase("en")
		.replace(/[^\p{L}\p{N}]+/gu, " ")
		.replace(/\s+/g, " ")
		.trim();
}

function getProtectedProperNames(dialogueLines) {
	const names = new Set();
	for (const line of dialogueLines || []) {
		if (isPresent(line?.speaker)) names.add(line.speaker.trim());
		const text = String(line?.text || "");
		for (const match of text.matchAll(/\p{Lu}[\p{L}\p{M}]*(?:['’][\p{L}\p{M}]+)?/gu)) {
			const token = match[0];
			if (/^i(?:['’](?:m|ll|d|ve))?$/iu.test(token)) continue;
			const prefix = text.slice(0, match.index).trimEnd();
			if (!prefix || /[.!?]["'”’)]*$/u.test(prefix)) continue;
			names.add(token);
		}
	}
	return [...names];
}

function containsProtectedProperName(value, properNames) {
	const valueTokens = normalizeProperName(value).split(" ").filter(Boolean);
	return properNames.some((name) => {
		const nameTokens = normalizeProperName(name).split(" ").filter(Boolean);
		if (nameTokens.length === 0 || nameTokens.length > valueTokens.length) return false;
		return valueTokens.some((_, index) =>
			nameTokens.every((token, offset) => valueTokens[index + offset] === token),
		);
	});
}

function normalizeVietnameseText(value) {
	return String(value || "")
		.toLocaleLowerCase("vi")
		.replace(/[^\p{L}\p{N}' ]/gu, " ")
		.replace(/\s+/g, " ")
		.trim();
}

function isObviousTranslationQuestion(question) {
	return /(?:dịch|nghĩa|có nghĩa|muốn nói gì|tiếng việt|translation|mean in vietnamese)/iu.test(
		String(question || ""),
	);
}

function isTranslationOnlyMultipleChoice(task, sourceLine) {
	return (
		isObviousTranslationQuestion(task.question) ||
		(isPresent(task.answer) &&
			normalizeVietnameseText(task.answer) ===
				normalizeVietnameseText(sourceLine?.translation))
	);
}

function isGrammarInContextQuestion(question) {
	return /(?:kiểu câu|cấu trúc|ngữ pháp|lịch sự|polite|grammar|vì sao (?:lại )?dùng|tại sao (?:lại )?dùng)/iu.test(
		String(question || ""),
	);
}

function getQuestionSimilarity(firstQuestion, secondQuestion) {
	const firstWords = new Set(normalizeVietnameseText(firstQuestion).split(" "));
	const secondWords = new Set(normalizeVietnameseText(secondQuestion).split(" "));

	firstWords.delete("");
	secondWords.delete("");

	if (firstWords.size === 0 || secondWords.size === 0) return 0;

	const sharedWords = [...firstWords].filter((word) => secondWords.has(word));
	const allWords = new Set([...firstWords, ...secondWords]);
	return sharedWords.length / allWords.size;
}

function getAnswerPosition(task) {
	if (!Array.isArray(task.options)) return -1;
	return task.options.findIndex((option) => option === task.answer);
}

function countFillBlankAnswers(task) {
	return Array.isArray(task.answers) ? task.answers.length : 0;
}

function countAnswerWords(answer) {
	return (
		String(answer || "").match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) || []
	).length;
}

function countDialogueWords(text) {
	return (String(text || "").match(/[\p{L}\p{N}]+(?:['\u2019][\p{L}\p{N}]+)*/gu) || []).length;
}

function normalizeA1Phrase(value) {
	return String(value || "")
		.toLowerCase()
		.replace(/[’‘]/g, "'")
		.replace(/[^\p{L}\p{N}' ]/gu, " ")
		.replace(/\s+/g, " ")
		.trim();
}

function phraseAppearsInSource(phrase, source) {
	const normalizedPhrase = normalizeA1Phrase(phrase);
	const normalizedSource = normalizeA1Phrase(source);
	return Boolean(
		normalizedPhrase && ` ${normalizedSource} `.includes(` ${normalizedPhrase} `),
	);
}

function getFillBlankTargets(task) {
	if (
		!Array.isArray(task.parts) ||
		!Array.isArray(task.answers) ||
		task.parts.length !== task.answers.length + 1
	) {
		return [];
	}

	let cursor = 0;
	return task.answers.map((answer, index) => {
		cursor += task.parts[index].length;
		const start = cursor;
		cursor += answer.length;
		return {
			normalized: normalizeText(answer),
			answer,
			start,
			end: cursor,
		};
	});
}

function reconstructDialogueClozeLine(line) {
	if (!Array.isArray(line.parts)) {
		return "";
	}

	return line.parts
		.map((part) => {
			if (typeof part === "string") {
				return part;
			}

			if (part && typeof part === "object" && !Array.isArray(part)) {
				return part.blank || "";
			}

			return "";
		})
		.join("");
}

function validateDialogueClozeTask(
	task,
	dialogueLines,
	taskLabel,
	errors,
	isA2 = false,
	strictA1V3Rules = false,
	properNames = [],
	fullDialogue = false,
	allowUnblankedLines = false,
) {
	if (!Array.isArray(task.lines) || task.lines.length === 0) {
		errors.push(`${taskLabel}: dialogueCloze lines must be a non-empty array.`);
		return;
	}

	if ((!isA2 || fullDialogue) && task.lines.length !== dialogueLines.length) {
		errors.push(
			`${taskLabel}: dialogueCloze must include all ${dialogueLines.length} dialogue lines.`,
		);
	}

	const blankIds = new Set();
	let expectedBlankId = 1;
	let previousSourceIndex = -1;

	task.lines.forEach((line, lineIndex) => {
		const lineLabel = `${taskLabel}, dialogueCloze line ${lineIndex + 1}`;

		const sourceIndex = isA2
			? dialogueLines.findIndex((item) => String(item.id) === String(line?.dialogueLineId))
			: lineIndex;
		const sourceLine = dialogueLines[sourceIndex];

		if (!line || typeof line !== "object" || Array.isArray(line)) {
			errors.push(`${lineLabel}: line must be an object.`);
			return;
		}

		if (!sourceLine) {
			errors.push(`${lineLabel}: no matching source dialogue line.`);
			return;
		}
		if (isA2 && sourceIndex <= previousSourceIndex) {
			errors.push(`${lineLabel}: dialogue lines must be unique and in forward order.`);
		}
		previousSourceIndex = sourceIndex;

		if (String(line.dialogueLineId) !== String(sourceLine.id)) {
			errors.push(
				`${lineLabel}: dialogueLineId must match dialogue line ${sourceLine.id}.`,
			);
		}

		if (line.speaker !== sourceLine.speaker) {
			errors.push(
				`${lineLabel}: speaker must match dialogue line ${sourceLine.id}.`,
			);
		}

		if (!Array.isArray(line.parts)) {
			errors.push(`${lineLabel}: parts must be an array.`);
			return;
		}

		let blankCount = 0;

		line.parts.forEach((part, partIndex) => {
			if (typeof part === "string") {
				return;
			}

			if (!part || typeof part !== "object" || Array.isArray(part)) {
				errors.push(
					`${lineLabel}: part ${partIndex + 1} cannot be reconstructed.`,
				);
				return;
			}

			blankCount += 1;
			if (
				strictA1V3Rules &&
				containsProtectedProperName(part.blank, properNames)
			) {
				errors.push(
					`${lineLabel}: A1 v3 Dialogue Cloze must not hide proper name "${part.blank}".`,
				);
			}

			if (!isPresent(part.blank)) {
				errors.push(`${lineLabel}: blank ${blankCount} is missing blank text.`);
			}

			if (!isPresent(part.id)) {
				errors.push(`${lineLabel}: blank ${blankCount} is missing id.`);
				return;
			}

			const blankId = String(part.id);

			if (blankIds.has(blankId)) {
				errors.push(
					`${taskLabel}: duplicate dialogueCloze blank id "${blankId}".`,
				);
			}

			blankIds.add(blankId);

			if (blankId !== String(expectedBlankId)) {
				errors.push(
					`${lineLabel}: expected blank id "${expectedBlankId}", found "${blankId}".`,
				);
			}

			expectedBlankId += 1;
		});

		if (blankCount === 0 && !allowUnblankedLines) {
			errors.push(`${lineLabel}: must contain at least one blank.`);
		}

		const reconstructed = reconstructDialogueClozeLine(line);

		if (reconstructed !== sourceLine.text) {
			errors.push(
				`${lineLabel}: completed cloze must reconstruct dialogue line ${sourceLine.id} exactly.`,
			);
		}
	});
}

// A2 v5 quiz: never re-ask a blanked line on its own, keep English options short and not copied from the subtitle.
function validateA2V5Quiz(tasks, dialogueLines, errors) {
	const lineById = new Map(dialogueLines.map((line) => [line.id, line]));
	const fillIndex = new Map();
	tasks.forEach((task, index) => { if (task?.type === "fillBlank") fillIndex.set(task.dialogueLineId, index); });
	const { a2V5PlayLinesRange: playRange, a2V5EnglishOptionMaxWords: maxWords } = structureRules;

	tasks.forEach((task, index) => {
		if (task?.type !== "multipleChoice") {
			if (task?.playLineIds !== undefined) errors.push(`Task ${task.id}: only multipleChoice may use playLineIds.`);
			return;
		}
		const label = `Task ${task.id}`;
		const ids = task.playLineIds;
		if (ids !== undefined) {
			if (!Array.isArray(ids) || ids.length < playRange.min || ids.length > playRange.max ||
				ids.some((id, i) => !lineById.has(id) || (i > 0 && id !== ids[i - 1] + 1))) {
				errors.push(`${label}: playLineIds must be ${playRange.min}-${playRange.max} consecutive dialogue lines.`);
				return;
			}
			if (!ids.includes(task.dialogueLineId)) errors.push(`${label}: playLineIds must include dialogueLineId ${task.dialogueLineId}.`);
			for (const id of ids) {
				if (fillIndex.get(id) > index) errors.push(`${label}: line ${id} is played before its Fill Blank task and would give away the answer.`);
			}
		} else if (fillIndex.has(task.dialogueLineId)) {
			errors.push(`${label}: A2 v5 does not quiz a single line that already has a Fill Blank task (line ${task.dialogueLineId}).`);
		}
		if (/^\s*`[^`\s]+`\s+là gì\s*\?/iu.test(String(task.question || ""))) errors.push(`${label}: A2 v5 does not ask for the meaning of a single word.`);
		if (task.quizType !== "grammar" && task.quizType !== "response") return;
		for (const option of task.localized?.options || []) {
			if (option?.vi !== option?.en) errors.push(`${label}: A2 v5 ${task.quizType} options must be English in both locales.`);
			else if (countDialogueWords(option.en) > maxWords) errors.push(`${label}: A2 v5 English options may have at most ${maxWords} words: "${option.en}".`);
		}
		const heard = (ids ?? [task.dialogueLineId]).map((id) => normalizeText(lineById.get(id)?.text)).join(" ");
		const answer = normalizeText(task.answer);
		if (answer && ` ${heard} `.includes(` ${answer} `)) errors.push(`${label}: the answer can be copied from the subtitle.`);
	});
}

export function validateDialogue(data, options = {}) {
	const usefulWordsRange = options.usefulWords || structureRules.usefulWords;

	const normalizedLevel = String(data?.metadata?.level || "").toLowerCase();
	const isA1 = normalizedLevel === "a1" || normalizedLevel === "beginner";
	const isA2 = normalizedLevel === "a2";
	const strictA2Rules = isA2 && Number(data?.metadata?.a2ContentRulesVersion) >= 1;
	const strictA2V2Rules = isA2 && Number(data?.metadata?.a2ContentRulesVersion) >= 2;
	const strictA2V3Rules = isA2 && Number(data?.metadata?.a2ContentRulesVersion) === 3;
	const strictA1Rules =
		isA1 && Number(data?.metadata?.a1ContentRulesVersion) >= 2;
	const strictA1V3Rules =
		isA1 && Number(data?.metadata?.a1ContentRulesVersion) >= 3;
	const strictA1V4Rules = isA1 && Number(data?.metadata?.a1ContentRulesVersion) >= 4;
	const strictA1V5Rules = isA1 && Number(data?.metadata?.a1ContentRulesVersion) >= 5;
	// A1 v6 / A2 v4 build on v5 / v2-v3 with shorter lessons and arrangeWords.
	const strictA1V6Rules = isA1 && Number(data?.metadata?.a1ContentRulesVersion) >= 6;
	const strictA2V4Rules = isA2 && Number(data?.metadata?.a2ContentRulesVersion) >= 4;
	// A2 v5 (future courses): on top of v4, a lesson may hide a short phrase (2-3 words) in a few blanks.
	const strictA2V5Rules = isA2 && Number(data?.metadata?.a2ContentRulesVersion) >= 5;
	const a2BlankQualityRules = isA2 && Number(data?.metadata?.a2ContentRulesVersion) >= 3;
	const v6V4Rules = strictA1V6Rules || strictA2V4Rules;
	const versionLabel = strictA1V6Rules ? "A1 v6" : strictA2V4Rules ? "A2 v4" : strictA1V5Rules ? "A1 v5" : "A2 v2";
	const fillBlankRange =
		normalizedLevel === "a1" || normalizedLevel === "beginner"
			? strictA1V5Rules ? structureRules.a1V5FillBlankRange : strictA1V3Rules
				? structureRules.a1V3FillBlankRange
				: structureRules.a1FillBlankRange
			: strictA2V3Rules ? structureRules.a2V3FillBlankRange : strictA2V2Rules ? structureRules.a2V2FillBlankRange : strictA2Rules ? { min: 1, max: 2 } : structureRules.fillBlankRange;

	const errors = [];
	// A literal question mark inside a Vietnamese word indicates lost characters.
	function checkVietnameseEncoding(value, field = '$', inVietnamese = false) {
		if (typeof value === 'string') {
			if (inVietnamese && /\p{L}\?\p{L}/u.test(value)) errors.push(`${field}: Vietnamese text contains a question mark between letters; check UTF-8 encoding.`);
			return;
		}
		if (!value || typeof value !== 'object') return;
		for (const [key, child] of Object.entries(value)) {
			checkVietnameseEncoding(child, Array.isArray(value) ? `${field}[${key}]` : `${field}.${key}`, inVietnamese || key === 'vi');
		}
	}
	checkVietnameseEncoding(data);
	const warnings = [];
	const mcReport = {
		total: 0,
		translationOnly: 0,
		answerPositionDistribution: { A: 0, B: 0, C: 0, D: 0 },
		grammarInContext: 0,
		categoryDistribution: { comprehension: 0, grammar: 0, usage: 0 },
		quizTypeDistribution: { comprehension: 0, intent: 0, grammar: 0, response: 0 },
		legacyCategoryDistribution: { comprehension: 0, grammar: 0, usage: 0 },
	};
	const restrictedA1ContractionPattern = strictA1V6Rules
		? /\b(?:i['’](?:d|ve)|we['’](?:ll|ve)|you['’]d)\b/giu
		: /\b(?:i['’](?:ll|d|ve)|we['’](?:ll|ve)|you['’]d)\b/giu;
	const allowedMcCategories = new Set([
		"comprehension",
		"grammar",
		"usage",
	]);

	// ------------------------------------------------------------
	// Metadata
	// ------------------------------------------------------------

	if (!data?.metadata) {
		errors.push("Missing metadata.");
	}
	if (options.requireLocalization || Number(data?.metadata?.localizationVersion) >= 1) {
		validateLocalization(data, errors);
	}

	// ------------------------------------------------------------
	// Dialogue
	// ------------------------------------------------------------

	const dialogueLines = Array.isArray(data?.dialogue) ? data.dialogue : null;
	const protectedProperNames = (strictA1V3Rules || strictA2Rules)
		? getProtectedProperNames(dialogueLines || [])
		: [];
	if (strictA1V4Rules || strictA2V2Rules) {
		protectedProperNames.push("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday", "January", "February", "March", "April", "June", "July", "August", "September", "October", "November", "December");
	}

	if (strictA2V2Rules && dialogueLines?.length) {
 const average = dialogueLines.reduce((total, line) => total + countDialogueWords(line.text), 0) / dialogueLines.length;
 const averageRange = strictA2V4Rules ? structureRules.a2V4AverageWordsRange : structureRules.a2V2AverageWordsRange;
 if (dialogueLines.length < 12 || dialogueLines.length > 16) errors.push(`${strictA2V4Rules ? "A2 v4" : "A2 v2"} requires 12-16 dialogue lines.`);
 if (average < averageRange.min || average > averageRange.max) errors.push(`${strictA2V4Rules ? "A2 v4" : "A2 v2"} requires an average of ${averageRange.min}-${averageRange.max} words per line; found ${average.toFixed(1)}.`);
}
	if (strictA2V4Rules && dialogueLines?.length) {
		if (Object.hasOwn(data.metadata || {}, "a1ContentRulesVersion")) errors.push("A2 v4 lessons must not carry metadata.a1ContentRulesVersion.");
		const connector = new RegExp(`\\b(?:${structureRules.a2V4Connectors.join("|")})\\b`, "iu");
		const connectorLines = dialogueLines.filter(line => connector.test(String(line.text || ""))).length;
		if (connectorLines < structureRules.a2V4MinConnectorLines) errors.push(`A2 v4 requires at least ${structureRules.a2V4MinConnectorLines} lines with because/so/when/but/if; found ${connectorLines}.`);
		const forms = findA2GrammarForms(dialogueLines.map(line => line.text).join(" "));
		if (forms.length < structureRules.a2V4MinGrammarForms) errors.push(`A2 v4 requires at least ${structureRules.a2V4MinGrammarForms} A2 grammar forms (past simple, will, comparative, should, have to, could); found ${forms.join(", ") || "none"}.`);
	}
	if (v6V4Rules && dialogueLines?.length) validateCharacterVoice(dialogueLines, errors);
	if (strictA1V6Rules && dialogueLines?.length) {
		const lineRange = structureRules.a1V6DialogueRange;
		if (dialogueLines.length < lineRange.min || dialogueLines.length > lineRange.max) errors.push(`A1 v6 requires ${lineRange.min}-${lineRange.max} dialogue lines; found ${dialogueLines.length}.`);
		for (const [index, line] of dialogueLines.entries()) {
			const stiff = String(line.text || "").match(/\b(?:I am|it is|that is|what is|there is|let us|do not|does not|is not|are not|cannot|can not|we are|you are)\b/iu);
			if (stiff) warnings.push(`Dialogue line ${index + 1}: "${stiff[0]}" may sound stiff; use the natural contraction unless the stress is intended.`);
		}
	}
	if (v6V4Rules) validateFeedbackQuality(data, errors);
const dialogueById = new Map();

	if (!dialogueLines) {
		errors.push("dialogue must be an array.");
	} else {
		if (dialogueLines.length === 0) {
			errors.push("dialogue must contain at least one line.");
		}

		const speakerAudioCounts = new Map();
		const seenAudioUrls = new Set();

		dialogueLines.forEach((line, index) => {
			const label = `Dialogue line ${index + 1}`;
			if (strictA2Rules && typeof line.text === "string") {
				const words = countDialogueWords(line.text);
				const maxWords = structureRules.a2MaxWordsPerLine;
				if (words > maxWords) errors.push(`${label}: A2 permits at most ${maxWords} words; found ${words}.`);

				if (/\bif\s+[^.!?]*\bhad\s+\w+[^.!?]*\b(?:would|could|might)(?:\s+have|'ve)\b|\b(?:would|could|might)\s+have\s+\w+[^.!?]*\bif\s+[^.!?]*\bhad\b|\b(?:has|have|had)\s+been\s+being\s+\w+/iu.test(line.text)) errors.push(`${label}: A2 v1 does not permit third conditionals or complex passives.`);
			}
			if (strictA1V3Rules && typeof line.text === "string") {
				const wordCount = countDialogueWords(line.text);
				if (strictA1V4Rules && (wordCount < 5 || wordCount > 8)) warnings.push(`${label}: A1 v4 target is 5-8 words; found ${wordCount}.`);
				if (wordCount > structureRules.a1MaxWordsPerLine) {
					errors.push(
						`${label}: A1 v3 dialogue lines may contain at most ${structureRules.a1MaxWordsPerLine} words; found ${wordCount}.`,
					);
				}
				if (/\b(?:will|won't|shall|shan't|did|didn't|was|wasn't|were|weren't|had|hadn't)\b|\bwould\b(?!\s+like\b)/iu.test(line.text)) {
					errors.push(
						`${label}: A1 v3 allows only Present Simple, Present Continuous, and simple can, would like, or going to patterns.`,
					);
				}
			}
			if (strictA1Rules && typeof line.text === "string") {
				for (const match of line.text.matchAll(restrictedA1ContractionPattern)) {
					const contraction = normalizeA1Phrase(match[0]);
					const explicitlyListed = Array.isArray(
						data.metadata?.teachesContractions,
					)
						? data.metadata.teachesContractions.some(
								(item) => normalizeA1Phrase(item) === contraction,
							)
						: false;
					const grammarNotes = normalizeA1Phrase(
						JSON.stringify(data.grammarNotes || []),
					);
					if (!explicitlyListed || !grammarNotes.includes(contraction)) {
						errors.push(
							`${label}: harder A1 contraction "${match[0]}" must be listed in metadata.teachesContractions and explained in grammarNotes.`,
						);
					}
				}
			}

			if (!isPresent(line.id)) {
				errors.push(`${label}: missing id.`);
			} else if (!Number.isInteger(line.id) || line.id < 1) {
				errors.push(`${label}: id must be a positive integer.`);
			}

			if (line.id !== index + 1) {
				errors.push(`${label}: expected id ${index + 1}, found ${line.id}.`);
			}

			if (dialogueById.has(String(line.id))) {
				errors.push(`${label}: duplicate id "${line.id}".`);
			} else if (isPresent(line.id)) {
				dialogueById.set(String(line.id), {
					...line,
					index,
				});
			}

			if (!isPresent(line.speaker)) {
				errors.push(`${label}: missing speaker.`);
			}

			if (!isPresent(line.text)) {
				errors.push(`${label}: missing English text.`);
			}

			if (!isPresent(line.translation)) {
				errors.push(`${label}: missing translation.`);
			}

			if (!isPresent(line.practicePriority)) {
				errors.push(`${label}: missing practicePriority.`);
			} else if (
				!Object.hasOwn(practicePriorityRanges, line.practicePriority)
			) {
				errors.push(
					`${label}: practicePriority must be simple, important, or veryImportant.`,
				);
			}

			if (!isPresent(line.audioUrl)) {
				errors.push(`${label}: missing audioUrl.`);
			} else if (seenAudioUrls.has(line.audioUrl)) {
				errors.push(`${label}: audioUrl must be unique per dialogue line.`);
			} else {
				seenAudioUrls.add(line.audioUrl);
			}

			if (isPresent(line.speaker) && isPresent(line.audioUrl)) {
				const speakerKey = normalizeText(line.speaker).replace(/\s+/g, "-");

				const appearance = (speakerAudioCounts.get(speakerKey) || 0) + 1;

				speakerAudioCounts.set(speakerKey, appearance);

				const expectedFile = `${speakerKey}-${String(appearance).padStart(2, "0")}.mp3`;

				if (!line.audioUrl.endsWith(`/${expectedFile}`)) {
					errors.push(
						`${label}: expected speaker audio numbering to end with "${expectedFile}".`,
					);
				}
			}
		});
	}

	// ------------------------------------------------------------
	// Useful Words
	// ------------------------------------------------------------

	if (!Array.isArray(data?.usefulWords)) {
		errors.push("usefulWords must be an array.");
	} else {
		const effectiveUsefulRange = strictA2V4Rules ? structureRules.a2V4UsefulWordsRange : usefulWordsRange;
		if (
			data.usefulWords.length < effectiveUsefulRange.min ||
			data.usefulWords.length > effectiveUsefulRange.max
		) {
			errors.push(
				`usefulWords must contain ${effectiveUsefulRange.min}-${effectiveUsefulRange.max} items, found ${data.usefulWords.length}.`,
			);
		}
		if (strictA2V4Rules) {
			// A2 v4 mixes single words with short phrases (two or more words) so learners also save chunks.
			const phraseCount = data.usefulWords.filter((item) => /\s/u.test(String(item?.word || "").trim())).length;
			if (phraseCount < structureRules.a2V4MinUsefulPhrases) errors.push(`A2 v4 needs at least ${structureRules.a2V4MinUsefulPhrases} useful phrases (two or more words); found ${phraseCount}.`);
		}

		const dialogueText = normalizeText(
			dialogueLines?.map((line) => line.text).join(" "),
		);

		data.usefulWords.forEach((item, index) => {
			const label = `Useful word ${index + 1}`;

			for (const field of ["word", "pronunciation", "meaning", "example"]) {
				if (!isPresent(item[field])) {
					errors.push(`${label}: missing ${field}.`);
				}
			}
			// v6/v4: learners save the example with its Vietnamese translation to the Notebook.
			if (v6V4Rules && (!isPresent(item.exampleVietnamese) || normalizeText(item.exampleVietnamese) === normalizeText(item.example))) {
				errors.push(`${label}: ${versionLabel} needs exampleVietnamese, a Vietnamese translation of the example.`);
			}
			// v6/v4: the example is a line, or a short part of a line, from this dialogue and contains the word.
			if (v6V4Rules && isPresent(item.example)) {
				const example = normalizeText(item.example);
				if (!dialogueText.includes(example)) errors.push(`${label}: ${versionLabel} example must come from the dialogue: "${item.example}".`);
				if (isPresent(item.word) && !example.includes(normalizeText(item.word))) errors.push(`${label}: ${versionLabel} example must contain "${item.word}".`);
			}

			if (
				isPresent(item.word) &&
				!dialogueText.includes(normalizeText(item.word))
			) {
				errors.push(
					`${label}: "${item.word}" does not appear in the dialogue.`,
				);
			}
		});
	}

	// ------------------------------------------------------------
	// Tasks
	// ------------------------------------------------------------

	if (!Array.isArray(data?.tasks)) {
		errors.push("tasks must be an array.");
	} else if (data.tasks.length === 0) {
		errors.push("tasks must not be empty.");
	} else {
		const tasks = data.tasks;
		if (strictA1V6Rules) {
			const range = structureRules.a1V6TaskCountRange;
			if (tasks.length < range.min || tasks.length > range.max) errors.push(`A1 v6 requires ${range.min}-${range.max} tasks; found ${tasks.length}.`);
		} else if (strictA1V5Rules && tasks.length !== 16) errors.push(`A1 v5 requires exactly 16 tasks; found ${tasks.length}.`);
		else if (strictA1V4Rules && !strictA1V5Rules && (tasks.length < 14 || tasks.length > 16)) errors.push(`A1 v4 requires 14-16 tasks; found ${tasks.length}.`);
		if (strictA1V4Rules && (!Array.isArray(data.grammarNotes) || data.grammarNotes.length < 2 || data.grammarNotes.length > 3)) errors.push("A1 v4 requires 2-3 grammarNotes.");
		if (strictA2Rules) {
			const range = strictA2V4Rules ? structureRules.a2V4TaskCountRange : strictA2V2Rules ? structureRules.a2V2TaskCountRange : structureRules.a2TaskCountRange;
			if (tasks.length < range.min || tasks.length > range.max) errors.push(`A2 requires ${range.min}-${range.max} tasks; found ${tasks.length}.`);
			const notes = Array.isArray(data.grammarNotes) ? data.grammarNotes : [];
			if (strictA2V2Rules ? notes.length < 2 : notes.length < 3 || notes.length > 4) errors.push(strictA2V2Rules ? "A2 v2 requires at least 2 grammarNotes." : `A2 v1 requires 3-4 grammarNotes; found ${notes.length}.`);
			if (strictA2V2Rules) {
				const examples = notes.map(note => String(note.example || "").split(/[=—]/)[0].trim().toLowerCase()).filter(Boolean);
				if (new Set(examples).size !== examples.length) errors.push("A2 v2 grammarNotes must use distinct examples so each note can be displayed.");
			}
			for (const note of notes) {
				const example = String(note.example || "").split(/[=—]/)[0].trim().toLowerCase();
				if (!example || !tasks.some(task => String(task.transcript || "").trim().toLowerCase() === example)) errors.push(`A2 v1 grammar note example must match a task transcript: ${note.example || "(missing)"}.`);
				if (strictA2V2Rules) {
					const linked = tasks.filter(task => String(task.transcript || "").trim().toLowerCase() === example && ["fillBlank", "multipleChoice", ...(strictA2V4Rules ? ["arrangeWords"] : [])].includes(task.type));
 if (linked.length < (strictA2V5Rules ? 1 : 2)) errors.push(`A2 v2 grammar note example must match at least two practice tasks: ${note.example || "(missing)"}.`);
				}
			}
		}

		if (strictA2V2Rules) {
 if (tasks.filter(task => task.type === "fillBlank").length < 5) errors.push("A2 v2 requires at least 5 fillBlank tasks.");
}
if (strictA1V4Rules || strictA2V2Rules) {
 for (const [index, note] of (data.grammarNotes || []).entries()) {
  const label = "Grammar note " + (index + 1);
  if (note.category && !["grammar", "contraction", "vocab-tip"].includes(note.category)) errors.push(label + ": invalid category.");
  for (const explanation of [note.explanation, note.localized?.explanation?.vi, note.localized?.explanation?.en]) {
   if (typeof explanation !== "string" || explanation.trim().length < 60 || (explanation.match(/[^.!?]+[.!?]+/g) || []).length < 2 || !/`[^`]+`/.test(explanation)) errors.push(label + ": explanation requires 60 characters, two sentences and a backtick keyword in vi/en.");
  }
  validateLocalizedPair(note.localized?.extraExample, label + " extraExample", errors);
  if (!isPresent(note.extraExample) || note.extraExample !== note.localized?.extraExample?.en || dialogueLines?.some(line => normalizeText(line.text) === normalizeText(note.extraExample))) errors.push(label + ": extraExample must be a new English example matching localized.extraExample.en.");
 }
}
const finalTask = tasks.at(-1);

		if (finalTask?.type !== "dialogueCloze") {
			errors.push("The final task must be dialogueCloze.");
		}

		const practiceTasks =
			finalTask?.type === "dialogueCloze" ? tasks.slice(0, -1) : tasks;

		const dialogueClozeCount = tasks.filter(
			(task) => task.type === "dialogueCloze",
		).length;

		if (dialogueClozeCount !== 1) {
			errors.push(
				`Expected exactly 1 dialogueCloze task, found ${dialogueClozeCount}.`,
			);
		}

		const fillBlankCount = practiceTasks.filter(
			(task) => task.type === "fillBlank",
		).length;
		if (strictA1V5Rules && !strictA1V6Rules && fillBlankCount > 0 && practiceTasks.filter(task => task.type === "fillBlank" && Array.isArray(task.answers) && task.answers.length === 2).length <= fillBlankCount / 2) {
			errors.push("A1 v5 requires most Fill Blank tasks to have two blanks.");
		}

		const multipleChoiceTasks = practiceTasks.filter(
			(task) => task.type === "multipleChoice",
		);
		const multipleChoiceCount = multipleChoiceTasks.length;
		const arrangeWordsTasks = practiceTasks.filter((task) => task.type === "arrangeWords");
		if (v6V4Rules) {
			const prefix = strictA1V6Rules ? "a1V6" : "a2V4";
			for (const [name, count, key] of [["fillBlank", fillBlankCount, "FillBlankTaskRange"], ["arrangeWords", arrangeWordsTasks.length, "ArrangeWordsRange"], ["multipleChoice", multipleChoiceCount, "MultipleChoiceRange"]]) {
				const range = strictA2V5Rules && name === "multipleChoice" ? structureRules.a2V5MultipleChoiceRange : structureRules[prefix + key];
				if (count < range.min || count > range.max) errors.push(`${versionLabel} requires ${range.min}-${range.max} ${name} tasks; found ${count}.`);
			}
		} else if (strictA1V5Rules && (fillBlankCount !== 10 || multipleChoiceCount !== 5)) errors.push(`A1 v5 requires 10 fillBlank and 5 multipleChoice tasks; found ${fillBlankCount} and ${multipleChoiceCount}.`);
		if (strictA2V2Rules && !strictA2V4Rules && (multipleChoiceCount < 9 || multipleChoiceCount > 10)) errors.push(`A2 v2 requires 9-10 multipleChoice tasks; found ${multipleChoiceCount}.`);
		if (strictA1V5Rules || strictA2V2Rules) {
			const counts = Object.fromEntries(structureRules.quizTypes.map(type => [type, 0]));
			for (const task of multipleChoiceTasks) {
				if (!Object.hasOwn(counts, task.quizType)) errors.push(`Task ${task.id}: quizType must be comprehension, intent, grammar, or response.`);
				else counts[task.quizType]++;
				if (task.quizType === "grammar" && task.showGrammarBeforeQuestion !== true) errors.push(`Task ${task.id}: grammar quiz requires showGrammarBeforeQuestion: true.`);
				if (task.showGrammarBeforeQuestion === true && task.quizType !== "grammar") errors.push(`Task ${task.id}: showGrammarBeforeQuestion is reserved for grammar quizzes.`);
			}
			const expected = strictA2V5Rules ? structureRules.a2V5QuizTypeRanges : strictA1V6Rules ? { comprehension: [1,2], intent: [1,1], grammar: [1,1], response: [1,1] } : strictA2V4Rules ? { comprehension: [2,3], intent: [1,2], grammar: [1,2], response: [1,2] } : strictA1V5Rules ? { comprehension: [2,2], intent: [1,1], grammar: [1,1], response: [1,1] } : { comprehension: [3,3], intent: [2,3], grammar: [2,2], response: [2,2] };
			for (const [type, [min,max]] of Object.entries(expected)) if (counts[type] < min || counts[type] > max) errors.push(`${versionLabel} requires ${min === max ? min : `${min}-${max}`} ${type} quiz questions; found ${counts[type]}.`);
			const required = strictA1V5Rules || strictA2V4Rules ? 1 : 2;
			const grammarTasks = multipleChoiceTasks.filter(task => task.showGrammarBeforeQuestion === true);
			if (grammarTasks.length < required) errors.push(`${versionLabel} requires at least ${required} multipleChoice task(s) with showGrammarBeforeQuestion: true.`);
			for (const task of grammarTasks) {
				const matchingNote = (Array.isArray(data.grammarNotes) ? data.grammarNotes : []).some(note => normalizeText(String(note.example || '').split(/[=—]/)[0]) === normalizeText(task.transcript || ''));
				if (!matchingNote) errors.push(`Task ${task.id}: showGrammarBeforeQuestion requires a grammar note matching the transcript.`);
			}
		}

		if (!isA2 && practiceTasks.length > 0 && fillBlankCount <= multipleChoiceCount) {
			errors.push(
				`Fill Blank should be the main practice type; found ${fillBlankCount} Fill Blank and ${multipleChoiceCount} Multiple Choice tasks.`,
			);
		}

		if (strictA2V5Rules) {
			const phraseBlanks = tasks
				.filter((task) => task?.type === "fillBlank" && Array.isArray(task.answers))
				.flatMap((task) => task.answers)
				.filter((answer) => typeof answer === "string" && /\s/u.test(answer.trim())).length;
			if (phraseBlanks < structureRules.a2V5PhraseBlanksRange.min || phraseBlanks > structureRules.a2V5PhraseBlanksRange.max) {
				errors.push(`A2 v5 needs ${structureRules.a2V5PhraseBlanksRange.min}-${structureRules.a2V5PhraseBlanksRange.max} phrase blanks (2-3 words) across the Fill Blank tasks; found ${phraseBlanks}.`);
			}
		}

		if (strictA2V5Rules) validateA2V5Quiz(tasks, dialogueLines || [], errors);
		else if (tasks.some((task) => task?.playLineIds !== undefined)) errors.push("playLineIds needs a2ContentRulesVersion 5.");

		const fillBlankTasksPerLine = new Map();
		const arrangeWordsLines = new Set();
		const v5FillIndices = new Map();
		let v5Articles = 0;
		let v5EasyPronouns = 0;
		const fillBlankTargetsPerLine = new Map();
		const seenTaskIds = new Set();
		const seenTasks = new Set();

		let previousLineIndex = -1;

		tasks.forEach((task, index) => {
			const taskLabel = `Task ${task.id ?? index + 1}`;

			// ----------------------------------------------------------
			// Task ID
			// ----------------------------------------------------------

			if (!isPresent(task.id)) {
				errors.push(`${taskLabel}: missing id.`);
			} else {
				const taskId = String(task.id);

				if (!Number.isInteger(task.id) || task.id < 1) {
					errors.push(`${taskLabel}: id must be a positive integer.`);
				}

				if (seenTaskIds.has(taskId)) {
					errors.push(`${taskLabel}: duplicate task id "${taskId}".`);
				}

				seenTaskIds.add(taskId);

				if (task.id !== index + 1) {
					errors.push(
						`${taskLabel}: expected ID ${index + 1}, found ${task.id}.`,
					);
				}
			}

			// ----------------------------------------------------------
			// Type
			// ----------------------------------------------------------

			if (!(v6V4Rules ? v6V4TaskTypes : supportedTaskTypes).has(task.type)) {
				errors.push(`${taskLabel}: unsupported type "${task.type}".`);
				return;
			}

			// ----------------------------------------------------------
			// Dialogue Cloze
			// ----------------------------------------------------------

			if (task.type === "dialogueCloze") {
				if (index !== tasks.length - 1) {
					errors.push(`${taskLabel}: dialogueCloze must be the final task.`);
				}

				validateDialogueClozeTask(
					task,
					dialogueLines || [],
					taskLabel,
					errors,
					isA2,
					strictA1V3Rules || strictA2Rules,
					protectedProperNames,
					strictA2V2Rules,
					strictA1V4Rules || (strictA2V2Rules && !strictA2V3Rules),
				);
				if (strictA1V4Rules || strictA2V2Rules) {
					const blanks = (Array.isArray(task.lines) ? task.lines : []).flatMap(line => Array.isArray(line?.parts) ? line.parts.filter(part => part && typeof part === "object") : []);
					const range = strictA1V5Rules ? structureRules.a1V5ClozeBlankRange : strictA1V4Rules ? structureRules.a1V4ClozeBlankRange : structureRules.a2V2ClozeBlankRange;
					if (strictA2V4Rules && (blanks.length < structureRules.a2V4ClozeBlankRange.min || blanks.length > structureRules.a2V4ClozeBlankRange.max)) errors.push(`${taskLabel}: A2 v4 requires ${structureRules.a2V4ClozeBlankRange.min}-${structureRules.a2V4ClozeBlankRange.max} cloze blanks; found ${blanks.length}.`);
					if (!strictA2V3Rules && !strictA2V4Rules && (blanks.length < range.min || blanks.length > range.max)) errors.push(`${taskLabel}: requires ${range.min}-${range.max} cloze blanks; found ${blanks.length}.`);
					if (strictA1V4Rules && Object.hasOwn(task, "distractors")) errors.push(`${taskLabel}: A1 v4 must not include distractors.`);
					if (strictA2V4Rules) {
						if (Object.hasOwn(task, "distractors")) errors.push(`${taskLabel}: A2 v4 must not include distractors.`);
					} else if (strictA2V2Rules) {
						const distractors = task.distractors;
						if (!Array.isArray(distractors) || distractors.length < 1 || distractors.length > 2 || distractors.some(word => typeof word !== "string" || !/^[A-Za-z]+(?:['’-][A-Za-z]+)*$/u.test(word))) errors.push(`${taskLabel}: A2 v2 requires 1-2 single-word distractors.`);
						else if (new Set([...distractors.map(normalizeText), ...blanks.map(part => normalizeText(part.blank))]).size !== new Set(blanks.map(part => normalizeText(part.blank))).size + distractors.length) errors.push(`${taskLabel}: distractors must be distinct and differ from answers.`);
					}
				}

				return;
			}

			// ----------------------------------------------------------
			// dialogueLineId
			// ----------------------------------------------------------

			if (!isPresent(task.dialogueLineId)) {
				errors.push(`${taskLabel}: missing dialogueLineId.`);
				return;
			}

			const sourceLine = dialogueById.get(String(task.dialogueLineId));

			if (!sourceLine) {
				errors.push(
					`${taskLabel}: dialogueLineId "${task.dialogueLineId}" does not exist.`,
				);
				return;
			}

			// ----------------------------------------------------------
			// Forward dialogue flow
			// ----------------------------------------------------------

			if (!isA2 && sourceLine.index < previousLineIndex) {
				errors.push(
					`${taskLabel}: tasks must practice dialogue lines in forward order without returning to an earlier line.`,
				);
			}

			previousLineIndex = sourceLine.index;

			// ----------------------------------------------------------
			// Source consistency
			// ----------------------------------------------------------

			const expectedScene = sourceLine.scene || data.metadata?.scene;

			const sourceFields = {
				speaker: sourceLine.speaker,
				transcript: sourceLine.text,
				scene: expectedScene,
				audioUrl: sourceLine.audioUrl,
			};

			Object.entries(sourceFields).forEach(([field, expected]) => {
				if (!isPresent(task[field])) {
					errors.push(`${taskLabel}: missing ${field}.`);
				} else if (task[field] !== expected) {
					errors.push(
						`${taskLabel}: ${field} must match dialogue line ${task.dialogueLineId}.`,
					);
				}
			});
			if (task.type === "arrangeWords") {
				const answer = Array.isArray(task.answer) ? task.answer.join(" ") : task.answer;
				const normalize = value => String(value || "").toLowerCase().replace(/[.,!?;:]/g, "").replace(/\s+/g, " ").trim();
				if (!Array.isArray(task.words) || task.words.length === 0 || task.words.some(word => typeof word !== "string" || !word.trim()) || !isPresent(answer) || normalize(answer) !== normalize(sourceLine.text) || normalize([...task.words].sort().join(" ")) !== normalize(String(answer || "").split(/\s+/).sort().join(" "))) errors.push(`${taskLabel}: arrangeWords requires words matching the answer and source transcript.`);
				if (v6V4Rules) {
					const range = strictA1V6Rules ? structureRules.a1V6ArrangeWordsLineWords : structureRules.a2V4ArrangeWordsLineWords;
					const lineWords = countDialogueWords(sourceLine.text);
					if (lineWords < range.min || lineWords > range.max) errors.push(`${taskLabel}: arrangeWords lines must have ${range.min}-${range.max} words for mobile; found ${lineWords}.`);
					if (Array.isArray(task.words) && task.words.length > range.max) errors.push(`${taskLabel}: arrangeWords may show at most ${range.max} word tiles.`);
					if (Array.isArray(task.words) && normalize(task.words.join(" ")) === normalize(answer)) errors.push(`${taskLabel}: arrangeWords tiles must be shuffled.`);
					arrangeWordsLines.add(String(task.dialogueLineId));
					validateLocalizedPair(task.localized?.instruction, `${taskLabel} instruction`, errors);
					validateLocalizedPair(task.localized?.explanation, `${taskLabel} explanation`, errors);
					if (!isPresent(task.instruction) || task.instruction !== task.localized?.instruction?.vi) errors.push(`${taskLabel}: instruction must match localized.instruction.vi.`);
					if (!isPresent(task.explanation) || task.explanation !== task.localized?.explanation?.vi) errors.push(`${taskLabel}: explanation must match localized.explanation.vi.`);
				}
			}

			// ----------------------------------------------------------
			// Fill Blank
			// ----------------------------------------------------------

			if (task.type === "fillBlank") {
				if (a2BlankQualityRules && (task.instruction !== "Nghe và điền các từ còn thiếu." || task.localized?.instruction?.vi !== "Nghe và điền các từ còn thiếu.")) errors.push(`${taskLabel}: A2 v3 instruction and localized.instruction.vi must be "Nghe và điền các từ còn thiếu."`);
				const lineKey = String(task.dialogueLineId);
				fillBlankTasksPerLine.set(
					lineKey,
					(fillBlankTasksPerLine.get(lineKey) || 0) + 1,
				);
				const blankCount = countFillBlankAnswers(task);

				if (
					blankCount < fillBlankRange.min ||
					blankCount > fillBlankRange.max
				) {
					errors.push(
						`${taskLabel}: Fill Blank must contain ${fillBlankRange.min}-${fillBlankRange.max} blanks for level ${normalizedLevel || "unknown"}.`,
					);
				}
				if (strictA1V3Rules && !strictA1V5Rules) {
					const maxBlanks = structureRules.a1V3FillBlankRange.max;
					if (blankCount > maxBlanks) {
						errors.push(
							`${taskLabel}: A1 v3 Fill Blank may contain at most ${maxBlanks} blank${maxBlanks === 1 ? "" : "s"} for a ${sourceLine.practicePriority || "simple"} line.`,
						);
					}
				}

				const hasParts = Array.isArray(task.parts);
				const hasAnswers = Array.isArray(task.answers);

				if (!hasParts || !hasAnswers) {
					errors.push(
						`${taskLabel}: Fill Blank requires parts and answers arrays.`,
					);
				}

				if (Object.hasOwn(task, "question")) {
					errors.push(
						`${taskLabel}: Fill Blank must use parts instead of question.`,
					);
				}

				if (hasParts && hasAnswers) {
					const hasValidParts = task.parts.every(
						(part) => typeof part === "string",
					);
					const hasValidAnswers = task.answers.every(
						(answer) => typeof answer === "string" && answer.length > 0,
					);
					if (a2BlankQualityRules && hasValidAnswers && hasValidParts) {
						if (task.answers.some(answer => /['’]/u.test(answer))) errors.push(`${taskLabel}: A2 v3 must not blank apostrophes or contractions.`);
						const a2AnswerPattern = strictA2V5Rules
							? /^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*(?: [\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*){0,2}$/u
							: /^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u;
						if (task.answers.some(answer => !a2AnswerPattern.test(answer))) errors.push(`${taskLabel}: ${strictA2V5Rules ? "A2 v5 answers must each be one word or a phrase of at most 3 words, without punctuation" : "A2 v3 answers must each be one word without punctuation"}.`);
						if (strictA2V5Rules && task.answers.filter(answer => /\s/u.test(answer)).length > 1) errors.push(`${taskLabel}: A2 v5 allows at most one phrase blank per Fill Blank task.`);
						if (task.answers.filter(answer => structureRules.a2V3ShortFunctionWords.includes(answer.toLowerCase())).length > 1) errors.push(`${taskLabel}: A2 v3 allows at most one short function word.`);
						if (task.answers.some(answer => structureRules.a2V3AdditionalProtectedFoods.some(food => [food, `${food}s`, `${food}es`].includes(answer.toLowerCase())))) errors.push(`${taskLabel}: A2 v3 must not blank protected food or drink names.`);
						let adjacentPairs = 0;
						for (let i = 1; i < task.answers.length; i++) if (!/[\p{L}\p{N}]/u.test(task.parts[i] || "")) adjacentPairs++;
						if (adjacentPairs > 1) errors.push(`${taskLabel}: A2 v3 allows at most one adjacent pair of blanks and never three consecutive blanks.`);
					}
					if ((strictA1V5Rules || strictA2V2Rules) && hasValidAnswers) {
						for (const answer of task.answers) {
							const word = answer.trim().toLowerCase();
							if (word.split(/\s+/u).some(token => structureRules.protectedFoodDrinkWords.some(name => token === name || token === `${name}s` || token === `${name}es`))) {
								errors.push(`${taskLabel}: Fill Blank must not hide protected food or drink name "${answer}".`);
							}
						}
					}
					if (strictA1V5Rules && hasValidAnswers && hasValidParts) {
						const previous = v5FillIndices.get(lineKey) || [];
						if (previous.length) errors.push(`${taskLabel}: A1 v5 allows only one Fill Blank per dialogueLineId (first task ${previous[0].id}).`);
						previous.push({ id: task.id ?? index + 1 }); v5FillIndices.set(lineKey, previous);
						if (task.answers.some(answer => /['’]/u.test(answer))) errors.push(`${taskLabel}: Fill Blank must not hide contractions or apostrophes.`);
						if (task.answers.some(answer => !/^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u.test(answer))) errors.push(`${taskLabel}: each Fill Blank answer must be one word without punctuation.`);
						v5Articles += task.answers.filter(answer => /^(?:a|the)$/iu.test(answer)).length;
						if (v5Articles > structureRules.a1V5MaxArticleBlanks) errors.push(`${taskLabel}: a/the may be blanked at most once per lesson.`);
						if (task.answers.length === 2) {
							v5EasyPronouns += task.answers.filter(answer => structureRules.a1V5PersonalPronouns.includes(answer.toLowerCase())).length;
							if (v5EasyPronouns > structureRules.a1V5MaxEasyPronouns) errors.push(`${taskLabel}: A1 v5 allows at most 2 personal pronoun blanks in two-blank Fill Blank tasks per lesson.`);
							if (!/[\p{L}\p{N}]/u.test(task.parts[1] || "")) errors.push(`${taskLabel}: two blanks must have at least one visible word between them.`);
							if (!strictA1V6Rules && !task.answers.some(answer => structureRules.a1V5EasyWords.includes(answer.toLowerCase()))) errors.push(`${taskLabel}: two blanks require at least one easy function or familiar word.`);
						}
						const validFeedback = values => Array.isArray(values) && values.length === task.answers.length && values.every(value => typeof value === "string" && value.trim());
						if (!validFeedback(task.blankFeedback) || !validFeedback(task.localized?.blankFeedback?.vi) || !validFeedback(task.localized?.blankFeedback?.en) || task.blankFeedback?.some((value, i) => value !== task.localized?.blankFeedback?.vi?.[i])) errors.push(`${taskLabel}: A1 v5 requires matching blankFeedback and localized vi/en feedback for each blank.`);
					}

					if ((strictA1V3Rules || strictA2Rules) && hasValidAnswers) {
						task.answers.forEach((answer) => {
							if (containsProtectedProperName(answer, protectedProperNames)) {
								errors.push(
									`${taskLabel}: A1 v3 Fill Blank must not hide proper name "${answer}".`,
								);
							}
						});
					}
					if (strictA1V4Rules && hasValidAnswers && task.answers.some(answer => /\s/u.test(answer))) errors.push(`${taskLabel}: A1 v4 answers must be single words.`);
					if (strictA2V2Rules && !strictA2V5Rules && hasValidAnswers && task.answers.some(answer => /\s/u.test(answer))) errors.push(`${taskLabel}: A2 v2 answers must be single words.`);
					if (strictA2V2Rules) {
						const validFeedback = values => Array.isArray(values) && values.length === blankCount && values.every(value => typeof value === "string" && value.trim());
						if (!validFeedback(task.blankFeedback) || !validFeedback(task.localized?.blankFeedback?.vi) || !validFeedback(task.localized?.blankFeedback?.en) || task.blankFeedback?.some((value, i) => value !== task.localized?.blankFeedback?.vi?.[i])) errors.push(`${taskLabel}: A2 v2 requires matching blankFeedback and localized vi/en feedback for every blank.`);
					}
					if (strictA2Rules && !strictA2V2Rules && hasValidAnswers) {
						for (const answer of task.answers) if (countDialogueWords(answer) > 2) errors.push(`${taskLabel}: A2 v1 blank answers may contain at most 2 words.`);
						if (blankCount > 1 && sourceLine.practicePriority === "simple") errors.push(`${taskLabel}: two A2 blanks are reserved for important lines.`);
					}

					if (!hasValidParts) {
						errors.push(
							`${taskLabel}: every Fill Blank part must be a string.`,
						);
					}

					if (!hasValidAnswers) {
						errors.push(
							`${taskLabel}: every Fill Blank answer must be a non-empty string.`,
						);
					}

					if (strictA1Rules && hasValidAnswers) {
						let consecutiveHiddenWords = 0;
						task.answers.forEach((answer, answerIndex) => {
							const separator = task.parts[answerIndex] || "";
							if (/[\p{L}\p{N}]/u.test(separator)) {
								consecutiveHiddenWords = 0;
							}
							const answerWordCount = strictA1V3Rules
								? countDialogueWords(answer)
								: countAnswerWords(answer);
							const maxAnswerWords = strictA1V3Rules
								? structureRules.a1V3FillBlankMaxAnswerWords
								: structureRules.a1FillBlankMaxAnswerWords;
							if (answerWordCount > maxAnswerWords) {
								errors.push(
									`${taskLabel}: A1 Fill Blank answers may contain at most ${maxAnswerWords} word${maxAnswerWords === 1 ? "" : "s"}; found ${answerWordCount} in "${answer}".`,
								);
							}
							consecutiveHiddenWords += answerWordCount;
							if (consecutiveHiddenWords > structureRules.a1FillBlankMaxAnswerWords) {
								errors.push(
									`${taskLabel}: A1 Fill Blank must not hide 3 or more consecutive words across adjacent blanks.`,
								);
							}
						});
					}

					if (task.parts.length !== task.answers.length + 1) {
						errors.push(
							`${taskLabel}: parts must contain one more item than answers.`,
						);
					} else if (hasValidParts && hasValidAnswers) {
						const completedSentence = task.parts.reduce(
							(sentence, part, partIndex) =>
								sentence + part + (task.answers[partIndex] || ""),
							"",
						);

						if (completedSentence !== sourceLine.text) {
							errors.push(
								`${taskLabel}: Fill Blank fields must reconstruct dialogue line ${task.dialogueLineId} exactly.`,
							);
						}

						const targets = getFillBlankTargets(task);
						const previousTargets = fillBlankTargetsPerLine.get(lineKey) || [];

						for (const target of targets) {
							const duplicate = previousTargets.find(
								(previous) =>
									previous.normalized === target.normalized ||
									(previous.start < target.end && target.start < previous.end),
							);

							if (duplicate) {
								errors.push(
									`${taskLabel}: Fill Blank target "${target.answer}" overlaps a target already used for dialogue line ${task.dialogueLineId}.`,
								);
							}
						}

						fillBlankTargetsPerLine.set(lineKey, [
							...previousTargets,
							...targets,
						]);
					}
				}
			}

			// ----------------------------------------------------------
			// Multiple Choice
			// ----------------------------------------------------------

			if (task.type === "multipleChoice") {
				if (strictA1V5Rules || strictA2V2Rules) {
					const question = String(task.localized?.question?.vi ?? task.question ?? '').replace(/`[^`]*`/g, '');
					if (/[“"]\s*[A-Za-z][A-Za-z'’ -]*\s*[”"]/.test(question)) errors.push(`${taskLabel}: quoted English in Vietnamese questions must use backticks.`);
					const options = Array.isArray(task.options) ? task.options : [];
					if (task.quizType === 'grammar' && options.length === 4 && options.every(option => typeof option === 'string' && /^`?[A-Za-z]+(?:['’-][A-Za-z]+)?`?$/.test(option)) && options.some(option => !/^`[^`]+`$/.test(option))) errors.push(`${taskLabel}: short English vocabulary options must be wrapped in backticks.`);
				}
				if (strictA2Rules || strictA1V4Rules) {
					const options = Array.isArray(task.options) ? task.options : [];
					const feedback = task.optionFeedback;
					const localized = task.localized?.optionFeedback;
					if (!Array.isArray(feedback) || feedback.length !== options.length || feedback.some(item => typeof item !== "string" || !item.trim()) || !Array.isArray(localized) || localized.length !== options.length || localized.some((item, i) => !item || typeof item.vi !== "string" || !item.vi.trim() || typeof item.en !== "string" || !item.en.trim() || item.vi !== feedback?.[i])) errors.push(`${taskLabel}: requires optionFeedback and matching vi/en localized feedback for every option.`);
				}
				mcReport.total += 1;
				if (Object.hasOwn(mcReport.quizTypeDistribution, task.quizType)) mcReport.quizTypeDistribution[task.quizType] += 1;
				else if (allowedMcCategories.has(task.mcCategory)) mcReport.legacyCategoryDistribution[task.mcCategory] += 1;
				if (allowedMcCategories.has(task.mcCategory)) {
					mcReport.categoryDistribution[task.mcCategory] += 1;
				}
				if (isA1 && (strictA1Rules || isPresent(task.mcCategory))) {
					if (!allowedMcCategories.has(task.mcCategory)) {
						errors.push(
							`${taskLabel}: A1 Multiple Choice mcCategory must be comprehension, grammar, or usage.`,
						);
					}
					if (task.mcCategory === "grammar" || task.mcCategory === "usage") {
						if (!isPresent(task.mcTarget)) {
							errors.push(
								`${taskLabel}: A1 ${task.mcCategory} questions require mcTarget from the linked dialogue line.`,
							);
						} else if (!phraseAppearsInSource(task.mcTarget, sourceLine.text)) {
							errors.push(
								`${taskLabel}: mcTarget "${task.mcTarget}" must appear in dialogue line ${task.dialogueLineId}.`,
							);
						}
					}
				}

				if (!isPresent(task.question)) {
					errors.push(`${taskLabel}: missing question.`);
				}

				if (!isPresent(task.answer)) {
					errors.push(`${taskLabel}: missing answer.`);
				}

				if (isTranslationOnlyMultipleChoice(task, sourceLine)) {
					mcReport.translationOnly += 1;
					errors.push(
						`${taskLabel}: Multiple Choice must not simply ask for the Vietnamese translation of dialogue line ${task.dialogueLineId}.`,
					);
				}

				if (isGrammarInContextQuestion(task.question)) {
					mcReport.grammarInContext += 1;
				}

				if (!Array.isArray(task.options) || task.options.length !== 4) {
					errors.push(`${taskLabel}: Multiple Choice must have exactly 4 options.`);
				} else {
					const normalizedOptions = task.options.map((option) =>
						normalizeVietnameseText(option),
					);
					const uniqueOptions = new Set(normalizedOptions);

					if (
						task.options.some((option) => !isPresent(option)) ||
						uniqueOptions.size !== task.options.length
					) {
						errors.push(
							`${taskLabel}: Multiple Choice options must be non-empty and unique.`,
						);
					}

					const answerOccurrences = task.options.filter(
						(option) => option === task.answer,
					).length;

					if (answerOccurrences !== 1) {
						errors.push(
							`${taskLabel}: answer must appear exactly once in options.`,
						);
					}

					const answerPosition = getAnswerPosition(task);
					if (answerPosition >= 0 && answerPosition <= 3) {
						const answerLetter = String.fromCharCode(65 + answerPosition);
						mcReport.answerPositionDistribution[answerLetter] += 1;
					}
				}
			}

			// ----------------------------------------------------------
			// Duplicate task detection
			// ----------------------------------------------------------

			const taskFingerprint = JSON.stringify({
				dialogueLineId: task.dialogueLineId,
				type: task.type,
				question: task.question,
				answer: task.answer,
				answers: task.answers,
				options: task.options,
				parts: task.parts,
			});

			if (seenTasks.has(taskFingerprint)) {
				errors.push(`${taskLabel}: exact duplicate task.`);
			}

			seenTasks.add(taskFingerprint);
		});

		// ------------------------------------------------------------
		// Multiple Choice quality and distribution
		// ------------------------------------------------------------

		for (const lineId of arrangeWordsLines) if (fillBlankTasksPerLine.has(lineId)) errors.push(`Dialogue line ${lineId}: arrangeWords and fillBlank must practice different lines.`);

		const answerPositions = multipleChoiceTasks
			.map(getAnswerPosition)
			.filter((position) => position >= 0 && position <= 3);

		if (mcReport.grammarInContext > 2) {
			warnings.push(
				`Found ${mcReport.grammarInContext} detectable grammar-in-context Multiple Choice tasks; usually use no more than 2 per dialogue.`,
			);
		}

		if (strictA1Rules && !strictA1V5Rules && multipleChoiceCount >= 4) {
			const comprehensionShare =
				mcReport.categoryDistribution.comprehension / multipleChoiceCount;
			if (
				comprehensionShare < structureRules.a1McComprehensionShare.min ||
				comprehensionShare > structureRules.a1McComprehensionShare.max
			) {
				errors.push(
					`A1 Multiple Choice should contain ${Math.round(structureRules.a1McComprehensionShare.min * 100)}-${Math.round(structureRules.a1McComprehensionShare.max * 100)}% comprehension questions; found ${mcReport.categoryDistribution.comprehension}/${multipleChoiceCount}.`,
				);
			}
			if (
				mcReport.categoryDistribution.grammar +
					mcReport.categoryDistribution.usage ===
				0
			) {
				errors.push(
					"A1 Multiple Choice must include grammar-in-context or usage questions grounded in dialogue lines.",
				);
			}
		}

		if (
			multipleChoiceCount >= 4 &&
			answerPositions.length === multipleChoiceCount
		) {
			const mostUsedPosition = Math.max(
				...Object.values(mcReport.answerPositionDistribution),
			);

			if (mostUsedPosition / multipleChoiceCount > 0.6) {
				errors.push(
					`Multiple Choice correct-answer positions are too concentrated: A=${mcReport.answerPositionDistribution.A}, B=${mcReport.answerPositionDistribution.B}, C=${mcReport.answerPositionDistribution.C}, D=${mcReport.answerPositionDistribution.D}.`,
				);
			}

			if (
				answerPositions.length >= 8 &&
				new Set(answerPositions.slice(0, 4)).size === 4 &&
				answerPositions.every(
					(position, index) => position === answerPositions[index % 4],
				)
			) {
				warnings.push(
					"Multiple Choice correct-answer positions follow an obvious repeating four-position pattern.",
				);
			}
		}

		const multipleChoiceTasksPerLine = new Map();
		for (const task of multipleChoiceTasks) {
			const lineKey = String(task.dialogueLineId);
			const fillBlankTargets = fillBlankTargetsPerLine.get(lineKey) || [];
			const normalizedAnswer = normalizeText(task.answer);

			if (
				normalizedAnswer &&
				fillBlankTargets.some(
					(target) => target.normalized === normalizedAnswer,
				)
			) {
				warnings.push(
					`Task ${task.id}: Multiple Choice answer duplicates a Fill Blank target on dialogue line ${task.dialogueLineId}. Check that it tests a different skill.`,
				);
			}

			const sameLineTasks = multipleChoiceTasksPerLine.get(lineKey) || [];
			for (const previousTask of sameLineTasks) {
				const similarity = getQuestionSimilarity(
					previousTask.question,
					task.question,
				);
				const sameAnswer =
					normalizeVietnameseText(previousTask.answer) ===
					normalizeVietnameseText(task.answer);

				if (similarity >= 0.8 || (sameAnswer && similarity >= 0.5)) {
					warnings.push(
						`Tasks ${previousTask.id} and ${task.id}: Multiple Choice questions on dialogue line ${task.dialogueLineId} may test the same thing.`,
					);
				}
			}

			multipleChoiceTasksPerLine.set(lineKey, [...sameLineTasks, task]);
		}

		// ------------------------------------------------------------
		// Fill Blank task counts follow the versioned practice-priority ranges.
		// ------------------------------------------------------------

		if (!isA2 && !strictA1V5Rules) dialogueLines?.forEach((line, index) => {
			const count = fillBlankTasksPerLine.get(String(line.id)) || 0;
			const priority = line.practicePriority || "simple";
			const priorityRanges = strictA1V3Rules
				? a1V3PracticePriorityRanges
				: practicePriorityRanges;
			const range = priorityRanges[priority] || priorityRanges.simple;

			if (count < range.min || count > range.max) {
				errors.push(
					`Dialogue line ${index + 1} (${priority}): expected ${range.min}-${range.max} standalone Fill Blank tasks, found ${count}. Multiple Choice and Dialogue Cloze do not count.`,
				);
			}
		});
	}

	return {
		valid: errors.length === 0,
		errors,
		warnings,
		report: {
			...mcReport,
			validationResult: errors.length === 0 ? "passed" : "failed",
		},
	};
}

function printFailure(errors) {
	console.error("❌ Dialogue validation failed:\n");

	errors.forEach((error) => console.error(`- ${error}`));
}

function printWarnings(warnings) {
	if (warnings.length === 0) return;

	console.warn("\nWarnings:");
	warnings.forEach((warning) => console.warn(`- ${warning}`));
}

function printMcReport(report) {
	const positions = report.answerPositionDistribution;

	console.log("\nMultiple Choice report:");
	console.log(`- Total MC count: ${report.total}`);
	const modern = report.quizTypeDistribution;
	const legacy = report.legacyCategoryDistribution;
	console.log(`- Quiz types: comprehension=${modern.comprehension}, intent=${modern.intent}, grammar=${modern.grammar}, response=${modern.response}`);
	if (Object.values(legacy).some(Boolean)) console.log(`- Legacy categories: comprehension=${legacy.comprehension}, grammar=${legacy.grammar}, usage=${legacy.usage}`);
	console.log(`- Translation-only MC count: ${report.translationOnly}`);
	console.log(
		`- Correct-answer positions: A=${positions.A}, B=${positions.B}, C=${positions.C}, D=${positions.D}`,
	);
	console.log(`- Validation result: ${report.validationResult}`);
}

async function runCli() {
	const filePath = process.argv[2];

	if (!filePath) {
		printFailure(["No file path provided."]);

		process.exitCode = 1;
		return;
	}

	let fileContents;

	try {
		fileContents = await fs.readFile(filePath, "utf8");
	} catch (error) {
		printFailure([
			error.code === "ENOENT"
				? `File not found: ${filePath}`
				: `Could not read file: ${error.message}`,
		]);

		process.exitCode = 1;
		return;
	}

	let data;

	try {
		data = JSON.parse(fileContents);
	} catch (error) {
		printFailure([`Invalid JSON: ${error.message}`]);

		process.exitCode = 1;
		return;
	}

	const result = validateDialogue(data, {
		requireLocalization: process.argv.includes("--require-localization"),
	});

	if (result.valid) {
		console.log("✅ Dialogue validation passed!");
		printWarnings(result.warnings);
		printMcReport(result.report);
		return;
	}

	printFailure(Number(data?.metadata?.a1ContentRulesVersion) >= 5 ? result.errors.map(error => `${filePath}: ${error}`) : result.errors);
	printWarnings(result.warnings);
	printMcReport(result.report);
	process.exitCode = 1;
}

const isRunDirectly =
	process.argv[1] &&
	import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isRunDirectly) {
	await runCli();
}
