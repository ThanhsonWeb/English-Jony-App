export const structureRules = Object.freeze({
	usefulWords: { min: 4, max: 10 },

	a1MaxWordsPerLine: 10,
	a2MaxWordsPerLine: 15,
	a2TaskCountRange: { min: 16, max: 20 },
	a1V4TaskCountRange: { min: 14, max: 16 },
	a1V5TaskCountRange: { min: 16, max: 16 },
	a1V5MultipleChoiceRange: { min: 5, max: 5 },
	a2V2MultipleChoiceRange: { min: 9, max: 10 },
	quizTypes: ["comprehension", "intent", "grammar", "response"],
	quizOptionSourceLocale: "en",
	a1V5FillBlankRange: { min: 1, max: 2 },
	a1V5MaxArticleBlanks: 1,
	a1V5EasyWords: ["please", "sorry", "thanks", "thank", "yes", "no", "ok", "okay", "hello", "hi", "excuse", "nice", "what", "where", "who", "how", "when", "here", "there", "now", "today", "for", "with", "in", "on", "at", "i", "you", "we", "he", "she", "it", "they", "me", "us", "my", "your", "our", "is", "are", "am", "can", "have", "has", "like", "want", "need", "get", "small", "a", "the"],
	a1V5PersonalPronouns: ["i", "you", "he", "she", "we", "they"],
	a1V5MaxEasyPronouns: 2,
	protectedFoodDrinkWords: ["cappuccino", "espresso", "americano", "macchiato", "latte", "mocha", "croissant", "baguette", "spaghetti", "sushi", "matcha", "focaccia", "bruschetta", "tiramisu", "quesadilla", "tortilla", "gnocchi", "risotto", "ramen", "gelato", "affogato"],
	a2V2TaskCountRange: { min: 21, max: 24 },
	a2V2PreferredTaskCountRange: { min: 21, max: 24 },
	a2V2PreferredDialogueRange: { min: 14, max: 16 },
	a2V2DialogueRange: { min: 12, max: 16 },
	a2V2AverageWordsRange: { min: 8, max: 11 },
	a2V2FillBlankRange: { min: 2, max: 3 },
	a2V3FillBlankRange: { min: 3, max: 4 },
	a2V3ShortFunctionWords: ["a", "an", "the", "i", "you", "is", "to"],
	a2V3AdditionalProtectedFoods: ["pizza"],
	a1V4ClozeBlankRange: { min: 3, max: 4 },
	a1V5ClozeBlankRange: { min: 5, max: 6 },
	a2V2ClozeBlankRange: { min: 5, max: 7 },
	a1PreferredMaxWordsPerLine: 8,
	a1FillBlankRange: { min: 1, max: 2 },
	a1V3FillBlankRange: { min: 1, max: 1 },
	a1FillBlankMaxAnswerWords: 2,
	a1V3FillBlankMaxAnswerWords: 1,
	a1V3FillBlankTasksPerLine: { min: 0, max: 1 },
	a1V3TaskCountRange: { min: 14, max: 16 },
	fillBlankRange: { min: 1, max: 3 },
	a1McComprehensionShare: { min: 0.5, max: 0.6 },
	a1AllowedContractions: [
		"I'm",
		"you're",
		"he's",
		"she's",
		"it's",
		"don't",
		"can't",
		"isn't",
		"aren't",
	],
	a1RestrictedContractions: ["I'll", "we'll", "I'd", "you'd", "I've", "we've"],

	// A1 v6 / A2 v4: shorter lessons with arrangeWords practice.
	a1V6TaskCountRange: { min: 14, max: 18 },
	// A1 must stay shorter than A2 (12-16 lines) in both lines and words.
	a1V6DialogueRange: { min: 10, max: 12 },
	a1V6FillBlankTaskRange: { min: 6, max: 8 },
	a1V6ArrangeWordsRange: { min: 3, max: 4 },
	a1V6MultipleChoiceRange: { min: 4, max: 5 },
	a1V6ArrangeWordsLineWords: { min: 4, max: 8 },
	a1V6AllowedContractions: ["I'm", "you're", "he's", "she's", "it's", "we're", "they're", "don't", "doesn't", "can't", "isn't", "aren't", "I'll", "let's", "that's", "what's", "there's"],
	a2V4TaskCountRange: { min: 16, max: 22 },
	a2V4FillBlankTaskRange: { min: 9, max: 11 },
	a2V4ArrangeWordsRange: { min: 0, max: 0 },
	a2V4MultipleChoiceRange: { min: 7, max: 9 },
	a2V4ArrangeWordsLineWords: { min: 4, max: 8 },
	a2V4AverageWordsRange: { min: 9, max: 12 },
	a2V4ClozeBlankRange: { min: 8, max: 10 },
	a2V4UsefulWordsRange: { min: 10, max: 10 },
	a2V4MinUsefulPhrases: 3,
	a2V4MinConnectorLines: 3,
	a2V4Connectors: ["because", "so", "when", "but", "if"],
	a2V4MinGrammarForms: 2,
	// A2 v5 (future courses): how many blanks across a lesson may hide a 2-3 word phrase.
	a2V5PhraseBlanksRange: { min: 1, max: 4 },
	// A2 v5 quiz: fewer questions, mostly on lines without blanks.
	a2V5MultipleChoiceRange: { min: 6, max: 8 },
	a2V5QuizTypeRanges: { comprehension: [2, 4], intent: [1, 2], grammar: [1, 1], response: [1, 2] },
	a2V5EnglishOptionMaxWords: 10,
	a2V5PlayLinesRange: { min: 2, max: 3 },
	boilerplateFeedbackPatterns: [
		"dùng để diễn đạt",
		"phù hợp với tình huống",
		"phù hợp với ngữ cảnh",
		"this fits the situation",
		"this fits the context",
		"is used to express",
	],
});

export const grammarNoteFormattingRule = "In both Vietnamese and English explanations, wrap the main formula or keyword in backticks and use __double underscores__ for an accompanying secondary term when useful; do not nest the two formats or underline full sentences.";

export const levelRules = Object.freeze({
	a1: [
		"Use very common everyday vocabulary.",
		"Use short, clear sentences of no more than 10 words, with simple grammar and usually one idea per sentence.",
		"Use only Present Simple, Present Continuous, and simple can + base verb, would like, and be going to + base verb patterns.",
		"Avoid unnecessary idioms, slang, and difficult words.",
		"Make the language very easy for beginners.",
		"Use one clear communication goal for the dialogue.",
		"Prefer useful everyday phrases and chunks.",
		"Do not force speakers to alternate.",
		"Avoid dialogue that depends on invisible physical actions when the characters are static.",
	],
	a2: [
		"Aim for 8-12 words per dialogue line; never exceed 15. Basic because, so, when, but, and and clauses are allowed.",
		"Use A1 grammar plus Past Simple, will, comparatives and superlatives, should, have to, and could. Avoid third conditionals and complex passives.",
		"Use common everyday vocabulary and slightly more varied sentences.",
		"Use simple connectors such as because, but, and so when natural.",
		"Use basic past and future forms when natural.",
		"Keep the language easy and practical.",
	],
	b1: [
		"Use natural everyday vocabulary and more varied sentence structures.",
		"Include explanations, reasons, and opinions when appropriate.",
		"Use common phrasal verbs and expressions when natural.",
		"Avoid unnecessary advanced vocabulary.",
	],
	b2: [
		"Use natural, fluent everyday English with broader vocabulary.",
		"Use more complex sentence structures, nuance, and natural expressions.",
		"Keep the conversation realistic rather than artificially academic.",
	],
});

const levelAliases = Object.freeze({ beginner: "a1" });

export function normalizeLevel(level) {
	const normalized = String(level || "")
		.trim()
		.toLowerCase();
	const resolved = levelAliases[normalized] || normalized;

	if (!levelRules[resolved]) {
		throw new Error(
			`Unsupported dialogue level "${level}". Use A1, A2, B1, or B2.`,
		);
	}

	return resolved;
}
