import {
	grammarNoteFormattingRule,
	levelRules,
	normalizeLevel,
	structureRules,
} from "./dialogue-rules.mjs";
import { getPublicAssetPath } from "../lib/dialogue-content-paths.mjs";
import fs from "node:fs";

// The character bible is shared with writers; internal to-do notes are left out of prompts.
function loadCharacterBible() {
	try {
		const text = fs.readFileSync(new URL("../../../docs/character-bible.md", import.meta.url), "utf8");
		return text.split(/\n## Chưa thống nhất/u)[0].trim();
	} catch {
		return "";
	}
}

function formatRules(rules) {
	return rules.map((rule) => `- ${rule}`).join("\n");
}

function formatSpeakerScenes(characters, scenes) {
	if (!scenes) {
		return "";
	}

	return characters
		.filter((character) => scenes[character])
		.map((character) => `- ${character}: "${scenes[character]}"`)
		.join("\n");
}

function formatPreviousDialogueSection(previousDialogue) {
	if (!Array.isArray(previousDialogue) || previousDialogue.length === 0) {
		return "";
	}

	return `
==================================================
PREVIOUS DIALOGUE — CONTINUITY CONTEXT
==================================================

The JSON below is the immediately previous dialogue in this course. Read it before writing the new dialogue.

- Continue naturally from what just happened; make the opening lines feel like the next scene.
- Preserve established facts, plans, items, relationships, and character knowledge.
- Do not reset the situation or make the characters act as if they are meeting for the first time.
- Avoid contradictions with events or details in the previous dialogue.

${JSON.stringify(previousDialogue, null, 2)}
`;
}

export function buildDialoguePrompt(lessonConfig) {
	const {
		courseId,
		contentType,
		dialogueId,
		title,
		courseTitle,
		courseDescription,
		characters,
		level,
		situation,
		thumbnail,
		scene: configuredScene,
		scenes,
		previousDialogue,
		teachesContractions = [],
		a1ContentRulesVersion = 4,
		a2ContentRulesVersion = 3,
	} = lessonConfig;

	const normalizedLevel = normalizeLevel(level);
	const isA1V5 = normalizedLevel === "a1" && Number(a1ContentRulesVersion) >= 5;
	const isA2V3 = normalizedLevel === "a2" && Number(a2ContentRulesVersion) === 3;
	// A1 v6 / A2 v4: 14-22 tasks with arrangeWords; v4 keeps the v3 blank-quality rules.
	const isA1V6 = normalizedLevel === "a1" && Number(a1ContentRulesVersion) >= 6;
	const isA2V4 = normalizedLevel === "a2" && Number(a2ContentRulesVersion) >= 4;
	const isA2V3Plus = isA2V3 || isA2V4;
	const isV6V4 = isA1V6 || isA2V4;
	const characterBible = isV6V4 ? loadCharacterBible() : "";
	const selectedLevelRules = normalizedLevel === "a2" ? ["Write 12-16 lines, aiming for 14-16 when the situation supports it. Mix natural 5-8 word replies with 9-14 word clauses using because, so, when, but or if. " + (isA2V4 ? "Average 9-12 words per line; hard maximum 15. At least 3 lines use because, so, when, but or if. Use at least 2 A2 forms naturally: Past Simple, will, comparatives, should, have to or could." : "Average 8-11 words per line; hard maximum 15.") + " Never pad lines with filler. Use natural spoken contractions such as I'll, I'm, don't, didn't, we've, that's and can't when context allows; avoid repeating names and use them at most once or twice per dialogue. Include context-appropriate everyday reactions, such as Actually or Sounds good, and develop a small meaningful turn in the situation rather than a mechanical question-and-answer exchange.", ...levelRules.a2.slice(1)] : normalizedLevel === "a1" ? ["Aim for 5-8 words per dialogue line; never exceed 10.", ...levelRules.a1] : levelRules[normalizedLevel];
	const fillBlankRange =
		normalizedLevel === "a1"
			? isA1V5 ? structureRules.a1V5FillBlankRange : structureRules.a1V3FillBlankRange
			: normalizedLevel === "a2" ? isA2V3 ? structureRules.a2V3FillBlankRange : structureRules.a2V2FillBlankRange : structureRules.fillBlankRange;
	const a1FillBlankRules =
		normalizedLevel === "a1"
			? isA1V5 ? `
A1 v${isA1V6 ? 6 : 5} Fill Blank rules:
- Use 1-2 single-word blanks. Do not hide proper names or words containing an apostrophe, including contractions. Never blank distinctive international food or drink names, including ${structureRules.protectedFoodDrinkWords.join(", ")} (including plural forms).
${isA1V6 ? "- Use two blanks only when both are meaningful targets; one good blank is better than a forced second one. Keep at least one complete visible word between two blanks." : `- If using two blanks, include one easy function or familiar word (${structureRules.a1V5EasyWords.join(", ")}) and one meaningful learning target. Keep at least one complete visible word between them.`}
- In two-blank Fill Blank tasks, use I, you, he, she, we or they as a blank at most twice across the whole lesson. Prefer suitable polite words, question words, or familiar location words when available, without forcing unnatural targets.
- Across all Fill Blank tasks, hide a or the no more than once in total.
- Use at most one Fill Blank task per dialogueLineId. Keep tasks in dialogue order without revisiting earlier lines.
- Every blank needs explanatory blankFeedback and localized.blankFeedback arrays for both vi and en; the vi array must equal blankFeedback.
` : `
A1 Fill Blank rules:

- Use at most 1 Fill Blank task per dialogue line, regardless of practicePriority.
- Create one only when it tests a meaningful English word or grammar item; skip the line if every possible blank would be trivial or a proper name.
- Each Fill Blank task must contain exactly 1 blank with exactly 1 word.
- Never make a second Fill Blank task for the same dialogue line.
- Never use a multi-word answer or hide 3 or more consecutive words across adjacent blanks.
- Never hide character names or other proper names, including people, cities, countries, and languages. Keep names visible in both Fill Blank and Dialogue Cloze.
- Only hide meaningful English vocabulary or grammar words; do not blank names, random articles, or trivial words.
- Keep enough words around each blank so its meaning is clear.
- Keep most of the sentence visible; do NOT make learners reconstruct a sentence.
- Do NOT hide a long phrase just because it is useful.

GOOD:
"There are so many drinks on this ____."
Answer: ["menu"]

BAD:
"____ the bread for this week."
Answer: ["We need to buy"]
`
			: normalizedLevel === "a2" ? `A2 Fill Blank: use ${isA2V3 ? "3-4" : "2-3"} blanks, each a single word without spaces. Prefer auxiliary and main verbs, phrasal verbs, or related prepositions. Never hide proper names or distinctive international food or drink names, including ${structureRules.protectedFoodDrinkWords.join(", ")}${isA2V3 ? ", pizza" : ""} (including plural forms). Include blankFeedback and localized.blankFeedback with vi and en arrays matching answers; each vi item must equal blankFeedback at the same index.${isA2V3Plus ? " Do not blank apostrophe-containing words. Allow at most one adjacent pair and never three adjacent blanks. At most one answer may be a, an, the, I, you, is, or to. Prefer main verbs, -ed endings, auxiliaries, modals, meaningful adjectives/adverbs and prepositions." + (isA2V3 ? " Aim for 3 blanks in 8-10-word lines and 4 in longer lines; progress from 3 early to 4 later where natural." : " Aim for 2 blanks in shorter lines and 3 in longer lines.") + " Set instruction and localized.instruction.vi to Nghe và điền các từ còn thiếu." : ""}` : "";
	const a1MultipleChoiceRules =
		normalizedLevel === "a1"
			? isA1V5 ? `
${isA1V6 ? "A1 v6 Multiple Choice: 4-5 questions: 1-2 detail comprehension" : "A1 v5 Multiple Choice: exactly 5 questions: 2 detail comprehension"}, 1 communication intent, 1 contextual grammar and 1 natural English response. Assign quizType as comprehension, intent, grammar or response. Mark the grammar question showGrammarBeforeQuestion: true and link it to a matching grammarNotes example. Assign mcCategory comprehension, grammar, or usage; use mcTarget for grammar and usage.
` : `
A1 Multiple Choice balance:

- Add an "mcCategory" to every Multiple Choice task: "comprehension", "grammar", or "usage".
- For 4–6 Multiple Choice tasks, aim for 50–60% comprehension and 40–50% grammar plus usage. A useful split is 2/1/1 for 4 tasks, 3/1/1 for 5, and 3/1/2 or 3/2/1 for 6 (comprehension/grammar/usage).
- Include grammar-in-context questions about forms that actually appear in the linked dialogue line. Keep the question grounded in what the speaker said, not textbook terminology.
- When the dialogue naturally contains a useful A1 grammar pattern, include at least 1 grammar-in-context question (usually 1-2). Do not force one when there is no natural pattern.
- For every "grammar" or "usage" task, add "mcTarget" with the exact word or short phrase from that dialogue line that the question tests.
- Use "usage" for choosing a natural word or phrase in the situation; do not make it a dictionary definition.
- Keep the existing situation, intent, and meaning questions as the comprehension category.
- If the dialogue does not naturally support a grammar or usage question, do not invent one; use fewer MC tasks instead of forcing unrelated content.
`
			: "";
	const a1ContractionRules =
		normalizedLevel === "a1"
			? `
A1 contractions:

- Only these listed contractions may be used freely: ${(isA1V6 ? structureRules.a1V6AllowedContractions : structureRules.a1AllowedContractions).join(", ")}.${isA1V6 ? "\n- Prefer these natural contractions over stiff full forms such as I am, it is or do not, unless the full form is stressed on purpose." : ""}
- Avoid every other contraction by default, including ${structureRules.a1RestrictedContractions.filter(item => !isA1V6 || item !== "I'll").join(", ")}.
- Use a contraction outside the allowed list only when this lesson intentionally teaches it. List each exact form in metadata.teachesContractions and explain it in grammarNotes.
${teachesContractions.length ? `- This lesson explicitly teaches: ${teachesContractions.join(", ")}.` : ""}
`
			: "";
	const a1MetadataFields =
		normalizedLevel === "a1"
			? `\n\t\t"a1ContentRulesVersion": ${isA1V5 ? Number(a1ContentRulesVersion) : 4},\n\t\t"teachesContractions": ${JSON.stringify(teachesContractions)},`
			: normalizedLevel === "a2" ? `\n\t\t"a2ContentRulesVersion": ${Number(a2ContentRulesVersion)},` : "";
	const a1McCategoryField =
		normalizedLevel === "a1" ? `\n\t\t\t"mcCategory": "comprehension",` : "";

	const v6V4Range = (key) => structureRules[(isA1V6 ? "a1V6" : "a2V4") + key];
	const v6V4ExerciseRules = isV6V4 ? `- Create ${v6V4Range("TaskCountRange").min}-${v6V4Range("TaskCountRange").max} total tasks: ${v6V4Range("FillBlankTaskRange").min}-${v6V4Range("FillBlankTaskRange").max} fillBlank, ${isA1V6 ? `${v6V4Range("ArrangeWordsRange").min}-${v6V4Range("ArrangeWordsRange").max} arrangeWords` : "no arrangeWords"}, ${v6V4Range("MultipleChoiceRange").min}-${v6V4Range("MultipleChoiceRange").max} multipleChoice and exactly one final dialogueCloze. Include ${isA1V6 ? "2-3" : "at least 2"} grammarNotes with bilingual detailed explanations and extraExample.
- Multiple Choice quizType counts: ${isA1V6 ? "1-2 comprehension, 1 intent, 1 grammar and 1 response" : "2-3 comprehension, 1-2 intent, 1-2 grammar and 1-2 response"}. Mark grammar questions showGrammarBeforeQuestion: true and link each to a matching grammarNotes example.
${isA1V6 ? `- arrangeWords: choose short dialogue lines of 4-8 words so the word tiles fit a phone screen. Never put arrangeWords on a line that already has a fillBlank. Put the shuffled tiles in words (one tile per word, keep punctuation attached to its word), the full line in answer, and never give the tiles in the correct order.
- Every arrangeWords task needs instruction (equal to localized.instruction.vi) and explanation (equal to localized.explanation.vi) with vi and en; the explanation names the word-order point of that sentence, such as the question word first or the adjective before the noun.`: "- A2 v4 has no arrangeWords tasks: practise sentences with more fillBlank and multipleChoice instead."}
- Write grammarNotes and feedback in plain words a beginner understands. In Vietnamese avoid terms such as tính từ, âm tiết, động từ nguyên mẫu and so sánh nhất; show the pattern with short example words instead (sweet → sweeter, expensive → more expensive).
${isA1V6 ? "" : `- The final dialogueCloze hides ${structureRules.a2V4ClozeBlankRange.min}-${structureRules.a2V4ClozeBlankRange.max} blanks (at most one per line) and has no distractors, so A2 learners review more words.
`}- Use at most one fillBlank per dialogueLineId. Never blank words with an apostrophe (I'll, let's, that's, don't...): contractions stay visible because learners mistype apostrophes on phones.
- Spread the task types so learners do not meet the same type many times in a row. For each line, order fillBlank, ${isA1V6 ? "then arrangeWords, " : ""}then multipleChoice; keep lines in dialogue order and put the dialogueCloze last.
- Feedback must explain the specific word or choice. Never write generic feedback such as "dùng để diễn đạt ... trong câu này" or "This fits the situation".
- Give every task a unique sequential numeric id; linked tasks must preserve their line's speaker, transcript, scene and audioUrl.` : "";

	if (!selectedLevelRules) {
		throw new Error(`Unsupported CEFR level: ${normalizedLevel}`);
	}

	const defaultScene =
		configuredScene ||
		scenes?.[characters[0]] ||
		getPublicAssetPath(contentType, courseId, dialogueId, "bg.png");
	const thumbnailPath =
		thumbnail || getPublicAssetPath(contentType, courseId, "thumbnails", `${dialogueId}.png`);
	const audioPath = getPublicAssetPath(contentType, courseId, dialogueId, "audio");

	const hasSpeakerScenes =
		scenes && characters.some((character) => Boolean(scenes[character]));

	const sceneRules = hasSpeakerScenes
		? `
SCENE RULES

The characters are not necessarily in the same physical place.

Use these exact speaker-specific scene paths:

${formatSpeakerScenes(characters, scenes)}

Rules:

- Every dialogue line must use the scene belonging to its speaker.
- Every linked task must reuse the exact scene from its dialogue line.
- Never replace a speaker-specific scene with the default scene.
- Repeated tasks for the same dialogue line must preserve the same scene exactly.
- metadata.scene is only the fallback/default scene.
`
		: `
SCENE RULES

All dialogue lines use this shared scene:

"${defaultScene}"

Every linked task must reuse the same scene as its dialogue line.
`;

	return `
You are creating a dialogue lesson for StudyJony,
an English-learning application for Vietnamese learners.

COURSE

Course ID: ${courseId}
Dialogue ID: ${dialogueId}
Vietnamese title: ${title}
Course title hint: ${courseTitle || courseId}
Course description hint: ${courseDescription || situation}
Characters: ${characters.join(", ")}
Configured level: ${level}
Normalized CEFR level: ${normalizedLevel.toUpperCase()}
Situation: ${situation}
${formatPreviousDialogueSection(previousDialogue)}

LOCALIZATION (REQUIRED FOR EVERY NEW DRAFT)

- Set metadata.localizationVersion to 1.
- Include metadata.localized.courseTitle, courseDescription, title, and description, each with non-empty vi and en strings.
- metadata.localized.title.vi must equal metadata.title exactly; metadata.localized.description.vi must equal metadata.situation exactly.
- Translate course and dialogue titles/descriptions naturally into English. Do not leave a locale empty.
- Every task needs localized.title and localized.instruction with vi and en strings. If a task also has a plain title or instruction, its localized vi text must match exactly.
- Every Multiple Choice task also needs localized.question and localized.options. Keep question in Vietnamese matching localized.question.vi. For A2 v2, set optionSourceLocale to "en" and use English options as the answer key, identical to localized.options[i].en. For comprehension and intent, translate each corresponding option into Vietnamese in localized.options[i].vi; for response and grammar, keep English in both locales. Preserve option order and meaning. For older exercises without optionSourceLocale, options must match localized.options.vi.
- For response questions, make every distractor a natural complete English sentence in the same situation and setting, but inappropriate for the particular conversational purpose. Never use unrelated topics as distractors.
- Every Multiple Choice task must include optionFeedback with one short Vietnamese sentence per option, in the same order. Explain why the correct option fits or why each incorrect option is unsupported by the dialogue.
- Include localized.optionFeedback as an array of { "vi", "en" } pairs matching the options order. Each localized.optionFeedback[i].vi must exactly match optionFeedback[i], and its English sentence must preserve the same explanation.
- If a task has an explanation, completionMessage, or resultMessage, localize it too. Localize grammar note titles and explanations; their vi text must match the plain fields exactly.
- Keep dialogue.text and task transcripts in English. Keep dialogue.translation and vocabulary meanings in Vietnamese for learning.
- Generic buttons and statuses such as Continue, Check, Correct, and Try again belong to shared UI translation files; do not add them to this JSON.

${characterBible ? `==================================================
CHARACTER BIBLE
==================================================

Follow these character facts whenever Emma or Ben appear. The Vietnamese pronoun rules apply to every lesson: never translate Emma or Ben with "tôi", and never mix "bạn" and "cậu" as forms of address in one lesson.

${characterBible}

` : ""}${isV6V4 ? `==================================================
LENGTH AND STORY COHERENCE (CHECK BEFORE OUTPUT)
==================================================

- Write ${isA1V6 ? `${structureRules.a1V6DialogueRange.min}-${structureRules.a1V6DialogueRange.max}` : "12-16"} dialogue lines.${isA1V6 ? " An A1 lesson must stay shorter than an A2 lesson." : ""}
- Every line must answer or follow from the line before it. When a character asks a question, the next speaker answers it; when staff give a price, a customer reacts to it.
- Never contradict an earlier detail (for example, a hot day followed by ordering a hot drink without a reason, or a choice that changes with no explanation).
- Do not repeat the same information, such as saying the same order twice, unless the repetition has a clear purpose like staff confirming the order.
- Avoid using one word with two different meanings in the same lesson when it could confuse beginners (for example, hot weather and a hot drink).
- Before answering, read the dialogue from start to finish as the learner would and fix any line that does not follow naturally.

` : ""}==================================================
DIALOGUE RULES
==================================================

Dialogue length should depend on the situation.

- Use as many lines as needed to complete the communication goal naturally.
- Simple situations may be short.
- More complex situations may need more lines.
- Do not add filler just to reach a target.
- Do not cut useful dialogue just to stay under a limit.
- Keep the language appropriate for the configured CEFR level.
- For A1, aim for 8 words or fewer per dialogue line and never exceed ${structureRules.a1MaxWordsPerLine} words. Count contractions as one word.
- For A1, use only Present Simple, Present Continuous, and simple can + base verb, would like, and be going to + base verb patterns. Avoid past tenses, present perfect, will-future, passive voice, conditionals, and complex clauses.
- Most dialogues may naturally fall around 8–16 lines, but this is guidance, not a strict requirement.
- Use short sentences, common vocabulary, and simple structures.
- Give the dialogue ONE clear communication goal.
- Every line should naturally connect to the next.
- Do NOT force speakers to alternate.
- Avoid awkward sentences written only to teach grammar or vocabulary.
- Prefer useful everyday phrases and conversational chunks.
- Repeat useful vocabulary and conversational chunks naturally when helpful.
- Avoid repeating the same whole sentence or sentence pattern just to create practice.
- Prefer vocabulary and chunk repetition over full-sentence repetition.
- Every dialogue line must have a Vietnamese translation.
- Give every dialogue line a unique sequential numeric id, starting from 1.

NATURAL TURN-TAKING

- Do NOT mechanically alternate speakers line by line.
- A speaker may say 1–3 short sentences in one turn when that sounds natural.
- The same speaker may have two consecutive dialogue lines to explain, react, clarify, or add information before another character responds.
- Vary turn length naturally: some turns are very short; others may contain 2–3 simple sentences appropriate for the configured level.
- Do NOT force longer turns or consecutive lines just to satisfy this rule.
- Keep A1 sentences short, common, and easy. Do not increase language complexity to make a turn longer.
- Keep the exchange believable with static characters and focused on one clear communication goal.

BAD (mechanical alternation):
Ben: I like pasta.
Emma: Me too.
Ben: The chicken pasta looks good.
Emma: I want something lighter.

BETTER (natural turn lengths):
Ben: I like pasta. The chicken pasta looks good.
Emma: Me too, but I want something lighter. Maybe the soup.
Ben: What about the tomato soup?

STATIC-SCENE RULE

StudyJony characters are mostly static images.

Avoid dialogue that depends on visible physical actions the UI cannot show.

Avoid lines such as:

- "Pass me the pot."
- "Here you go."
- "Hold this."
- "Pull the rope."
- "Put this there."

Prefer dialogue about:

- what the characters see
- questions
- preferences
- plans
- opinions
- reactions
- decisions
- the current situation

A line should still feel believable if the learner only sees static characters.

Dialogue = what the learner hears and understands.

==================================================
EXERCISE RULES
==================================================

${isV6V4 ? v6V4ExerciseRules : normalizedLevel === "a2" ? `- Create 21-24 total tasks including at least 5 fillBlank, 9-10 multipleChoice and one final dialogueCloze. Include 3 paraphrased comprehension, 2-3 communication intent, 2 contextual grammar and 2 natural English response questions. Assign quizType as comprehension, intent, grammar or response. Mark both grammar questions showGrammarBeforeQuestion: true and link each to a matching grammarNotes example. Include at least 2 grammarNotes; each example must match the transcripts of at least two practice tasks.
- Build a purposeful learning sequence: listen to selected details, check comprehension, practice useful grammar in context, and choose realistic responses when appropriate.
- Give every exercise a distinct learning purpose and avoid unnecessary repetition. Make multiple choice distinguish tense, prepositions, or structures in context.
- Use only fillBlank, multipleChoice and the final dialogueCloze; arrangeWords = 0. A rich dialogue line may have consecutive fillBlank and multipleChoice tasks. Short reactions may have no tasks.
- Give each dialogue line a practicePriority of "simple", "important", or "veryImportant"; this does not impose a task count.
- Choose useful listening targets without requiring a Fill Blank for every dialogue line.
- Order tasks by dialogueLineId from beginning to end. For each line, place fillBlank before multipleChoice, followed by the final dialogueCloze.
- Give every task a unique sequential numeric id, starting from 1.
- Every linked task must include dialogueLineId referencing an existing dialogue line.
- Every linked task must preserve its dialogue line's speaker, transcript, scene, and audioUrl exactly.
- Do not create filler tasks just to increase task count.` : isA1V5 ? `- Create exactly 16 total tasks: 10 fillBlank, 5 multipleChoice and one final full-dialogue cloze. Include 2-3 grammarNotes, with bilingual detailed explanations and extraExample.
- Use Fill Blank, Multiple Choice, and exactly one final Dialogue Cloze. Use no more than one Fill Blank per line and follow dialogue order. Most Fill Blank tasks should have two meaningful non-adjacent blanks.
- Give every task a unique sequential numeric id; linked tasks must preserve their line's speaker, transcript, scene and audioUrl.` : normalizedLevel === "a1" ? `- Keep the lesson concise: use ${structureRules.a1V4TaskCountRange.min}–${structureRules.a1V4TaskCountRange.max} total tasks, including the final Dialogue Cloze. Include 2-3 basic grammarNotes.
- Create at most 1 standalone Fill Blank task per dialogue line, regardless of practicePriority; skip lines without a meaningful target rather than adding a trivial blank.
- Add only 3–4 useful Multiple Choice tasks across the dialogue when they test distinct comprehension, grammar-in-context, or real-life usage.
- Do not add filler tasks just to reach the target range; prefer the lower end when a question would be trivial or repetitive.
- Use only fillBlank, multipleChoice, and one final dialogueCloze.
- Give every task a unique sequential numeric id. Linked tasks need a valid dialogueLineId and must preserve the source line's speaker, transcript, scene, and audioUrl.
- Keep practice tasks in dialogue order; place fillBlank before multipleChoice for each line, followed by the final full-dialogue cloze.` : `- Practice the dialogue from beginning to end.
- Classify every dialogue line with practicePriority: "simple", "important", or "veryImportant".
- Use "simple" for a supporting, reaction, or low-value transition line.
- Use "important" for a useful reusable sentence or phrase worth practicing twice.
- Use "veryImportant" only for a core sentence directly tied to the dialogue's main communication goal and worth deeper repetition.
- Count only standalone Fill Blank tasks for per-line practice repetition.
- Multiple Choice is a separate learning check and does NOT count toward per-line practice.
- The final Dialogue Cloze is review and does NOT count toward per-line practice.
- A simple line must receive exactly 1 Fill Blank task.
- An important line must receive exactly 2 distinct Fill Blank tasks.
- A very important line must receive 2 distinct Fill Blank tasks${normalizedLevel === "a1" ? " and must never receive a third task" : " and may receive a third only when the line contains a third meaningful target"}.
- Keep repeated practice directly in the natural dialogue flow.
- Do NOT create a separate review section just for repetition.
- Avoid two tasks that test exactly the same thing.
- Fill Blank is the main task type.
- Multiple Choice should only be used when it genuinely checks learning.
- Do NOT create filler tasks just to increase task count.
- Quality is more important than task count.
- Give every task a unique sequential numeric id, starting from 1.
- Every linked task must include dialogueLineId.
- dialogueLineId must reference an existing dialogue line.
- Repeated tasks for the same line must preserve speaker, transcript, scene, and audioUrl exactly.
- Once practice moves to a later dialogueLineId, do not return to an earlier one.
- The only exception is the final full-dialogue review.
- For a typical dialogue, usually include around 4–6 meaningful Multiple Choice tasks when the conversation supports them.
- Do not force a quiz when it would be weak or repetitive.`}

Fill Blank:

- Use ${fillBlankRange.min}–${fillBlankRange.max} meaningful blanks per task.
- Blank useful words or phrases, not random filler words.
- Store the unchanged text around the blanks in a "parts" array.
- Use one entry in "answers" for every blank.
- Store parts and answers in left-to-right order.
- "parts" must contain exactly one more item than "answers".
- Interleaving parts and answers must reconstruct the original transcript exactly.
- Preserve punctuation and contractions from the original transcript.
- Do NOT use an underscore-based "question" field for Fill Blank tasks.
- Do NOT create the exact same Fill Blank task twice.
- If the same line receives multiple Fill Blank tasks, blank different useful words or phrases that do not overlap in the source sentence.
${a1FillBlankRules}

Example:

Transcript:
"I would like a small coffee, please."

Parts:
["I would like a ", " ", ", please."]

Answers:
["small", "coffee"]

Multiple Choice:

- Purpose: Multiple Choice is a separate learning check for comprehension, grammar-in-context, and usage. It must not act like another Fill Blank or translation exercise.
- Prefer questions about situation comprehension: what is happening, what the speaker needs or wants, or which information matters.
- Prefer questions about speaker intent: why the speaker says something, what the speaker is trying to do, or what a response shows.
- Prefer questions about sequence, decisions, and reactions: what should happen next, what the speaker decided, or how the speaker feels from context.
- Grammar-in-context is allowed only when the dialogue naturally contains a useful grammar or politeness pattern.
- Grammar-in-context questions must explain the function of language in the real situation, not test grammar terminology for its own sake.
${normalizedLevel === "a1" ? a1MultipleChoiceRules : normalizedLevel === "a2" ? `- Use grammar-in-context when it supports a useful real-life purpose.
- For realistic communication questions, provide meaningful context and a clear goal so learners can choose an appropriate response.
- Provide exactly one clearly correct answer and three plausible, natural distractors relevant to the situation. Make each distractor clearly unsuitable for the stated context and goal.
- For every Multiple Choice task, write a helpful explanation of why the answer fits in both Vietnamese and English. Put the Vietnamese explanation in "explanation" and matching "localized.explanation.vi", and the English explanation in "localized.explanation.en".` : "- Usually use 0-2 grammar-in-context questions per dialogue. Never force one when there is no useful natural pattern."}
- Use Multiple Choice only when it adds real learning value.
- In Vietnamese questions, wrap quoted English words and phrases in backticks; also wrap short English vocabulary options in backticks. Give every option specific bilingual vi/en feedback.
- Do NOT create a Multiple Choice task for every dialogue line.
- Each Multiple Choice task must test something different from every Fill Blank task linked to the same dialogue line.
- Keep questions short and easy for the configured CEFR level. For A1, use simple Vietnamese wording.
- Do NOT use Multiple Choice for vocabulary definitions or dictionary-style meaning questions.
- Do NOT ask for a Vietnamese translation of the entire English sentence.
- Do NOT simply ask for the Vietnamese meaning of the current dialogue line.
- Ask only about information clearly supported by the dialogue.
- Wrong answers must be plausible, clearly incorrect, and related to the same situation. Do not use silly or random distractors.
- Include exactly one correct answer.
- Include exactly four options.
- The correct answer must appear in options.
- Across the dialogue, distribute correct-answer positions roughly across A, B, C, and D.
- Do not heavily overuse one answer position.
- Avoid an obvious fixed pattern such as A-B-C-D-A-B-C-D.
- Keep the correct answer unchanged when balancing positions; reorder the options instead.
- For 5 Multiple Choice tasks, a natural distribution could be D, A, B, C, A.
- For 21 Multiple Choice tasks, a healthy distribution is roughly A:6, B:5, C:5, D:5.

BAD:
English: "Is it very sweet?"
Question: "Ben muốn nói gì?"
Answer: "Nó có ngọt lắm không?"

GOOD:
Question: "Ben đang hỏi về điều gì của chiếc muffin?"
Answer: "Độ ngọt."

Final review:

- The final task must have type "dialogueCloze".
- It must review the entire dialogue.
- Include every dialogue line in the original order.
- Preserve every speaker exactly.
- The completed cloze must reconstruct every original transcript exactly.
- ${normalizedLevel === "a1" ? isA1V5 ? "Include 5-6 blanks spread throughout the dialogue and no distractors; lines without blanks must remain present." : "Include 3-4 blanks in total and no distractors; lines without blanks must remain present." : normalizedLevel === "a2" ? isA2V4 ? "Include 8-10 blanks (at most one per line) and no distractors; lines without blanks must remain present." : isA2V3 ? "Include at least one meaningful blank in every dialogue line and 1-2 distinct single-word distractors in task.distractors." : "Include 5-7 blanks in total and 1-2 distinct single-word distractors in task.distractors; lines without blanks must remain present." : "Include useful blanks."}
- Replace useful words or phrases with blanks.
- Never blank character names or other proper names such as people, cities, countries, or languages; only hide meaningful English vocabulary or grammar words.
- Keep every proper name visible in its original position.
- Use unique sequential blank IDs beginning with "1".
- The final dialogueCloze does NOT require dialogueLineId at task level.
- Do NOT add task-level speaker, transcript, scene, or audioUrl.
- The final dialogueCloze task ID must be the next sequential number after the final practice task.

Exercise = how the learner practices and remembers the dialogue.

==================================================
AUDIO
==================================================

- Do not leave scene or audioUrl empty.
- Every dialogue line must use the configured scene and its correctly numbered audioUrl.
- Every linked task must reuse those exact values.
- Use exactly one MP3 per dialogue line.
- Number each speaker's audio independently starting at 01.
- Every task linked to a dialogue line must reuse that line's original audioUrl.
- Never create task-specific audio.
- The same dialogue line must always preserve the same speaker, transcript, scene, and audioUrl.

==================================================
USEFUL WORDS
==================================================

${isA2V4 ? `- Include exactly ${structureRules.a2V4UsefulWordsRange.max} useful items: about 6 single words and at least ${structureRules.a2V4MinUsefulPhrases} short phrases of two or more words (for example a phrasal verb or a chunk like "in case" or "How long").` : `- Include around ${structureRules.usefulWords.min}–${structureRules.usefulWords.max} useful words or phrases, depending on the dialogue.`}
- Do not add low-value vocabulary just to reach a number.
- Every useful word or phrase must actually appear in the dialogue.
- Prefer useful conversational chunks over low-value isolated vocabulary.
- Include pronunciation.
- Include Vietnamese meaning.
- Include one simple beginner-friendly example.${isV6V4 ? "\n- Take the example from the dialogue, word for word: use the line, or the short sentence or clause inside it, that contains the word or phrase. Keep it to about 12 words or fewer and cut at a full stop, comma or linking word (because, but, so) only if the cut part is still a complete, natural sentence.\n- Add exampleVietnamese: a natural Vietnamese translation of exactly that example, matching the tone of the dialogue translation." : ""}

==================================================
GRAMMAR
==================================================

- Grammar notes are optional.
- Include only useful patterns that already appear naturally in the dialogue.
- Do NOT force grammar into the conversation.
- Explain grammar simply for Vietnamese learners.
- Keep examples beginner-friendly. For A1 v4 and A2 v2, keep example as the exact dialogue transcript for matching. Add extraExample and localized.extraExample {vi,en} with a new English example outside the dialogue and its Vietnamese translation; extraExample must equal localized.extraExample.en. Each explanation and its vi/en translations must contain at least two sentences, at least 60 characters and a keyword wrapped in backticks. Optional category: grammar, contraction or vocab-tip.
- ${grammarNoteFormattingRule}
${normalizedLevel === "a1" ? "- Include 2-3 basic grammar notes." : normalizedLevel === "a2" ? "- Include at least 2 grammar notes, each linked by an exact transcript example to at least two practice tasks." : '- If no useful grammar point exists, return "grammarNotes": [].'}

==================================================
CORE LEARNING LOOP
==================================================

Natural dialogue
→ listen
${normalizedLevel === "a2" ? "→ practice selected useful language" : "→ practice each line"}
→ repeat useful language
→ check comprehension, grammar, and usage
→ full dialogue cloze
→ useful words
→ Sổ tay

==================================================
LANGUAGE DIFFICULTY — ${normalizedLevel.toUpperCase()}
==================================================

${formatRules(selectedLevelRules)}
${a1ContractionRules}

${normalizedLevel === "a2" ? "The CEFR level guides language difficulty and the learning sequence." : "The CEFR level controls language difficulty only."}

Task count may vary depending on the dialogue.

Prioritize learning quality over a fixed number of tasks.

${sceneRules}

==================================================
ASSET PATHS
==================================================

Default/fallback scene:
"${defaultScene}"

Thumbnail:
"${thumbnailPath}"

Audio format:
"${audioPath}/{speaker}-{number}.mp3"

==================================================
OUTPUT
==================================================

Return the complete JSON inside one fenced \`json\` code block.
Do not write explanations, summaries, or comments before or after the code block.
Keep the entire JSON in this single code block so it can be copied at once.

The Fill Blank, Multiple Choice, and Dialogue Cloze objects below are examples of possible task types only.
Do not create every task type for every dialogue line.
Task selection must follow the Exercise Rules above.

Use this structure:

{
	"metadata": {
		"courseId": "${courseId}",
		"dialogueId": "${dialogueId}",
		"contextualGlossaryVersion": 1,
		"title": "${title}",
		"localizationVersion": 1,
		"localized": {
			"courseTitle": { "vi": "", "en": "" },
			"courseDescription": { "vi": "", "en": "" },
			"title": { "vi": "${title}", "en": "" },
			"description": { "vi": "${situation}", "en": "" }
		},
		"level": "${normalizedLevel}",
		${a1MetadataFields}
		"situation": "${situation}",
		"scene": "${defaultScene}",
		"thumbnail": "${thumbnail}"
	},

	"dialogue": [
		{
			"id": 1,
			"speaker": "",
			"text": "",
			"translation": "",
			"practicePriority": "simple",
			"scene": "",
			"audioUrl": ""
		}
	],

	"usefulWords": [
		{
			"word": "",
			"pronunciation": "",
			"meaning": "",
			"example": ""${isV6V4 ? ",\n\t\t\t\"exampleVietnamese\": \"\"" : ""}
		}
	],

	"tasks": [
		{
			"id": 1,
			"dialogueLineId": 1,
			"type": "fillBlank",${isA2V3Plus ? '\n\t\t\t"instruction": "Nghe và điền các từ còn thiếu.",' : ''}
			"localized": {
				"title": { "vi": "", "en": "" },
				"instruction": { "vi": "${isA2V3Plus ? 'Nghe và điền các từ còn thiếu.' : ''}", "en": "" }${normalizedLevel === "a2" || isA1V5 ? `,\n\t\t\t\t"blankFeedback": { "vi": ${isA2V3 ? '["", "", ""]' : '["", ""]'}, "en": ${isA2V3 ? '["", "", ""]' : '["", ""]'} }` : ""}
			},
			"parts": ${isA2V3 ? '["", "", "", ""]' : normalizedLevel === "a2" ? '["", "", ""]' : '["", ""]'},
			"answers": ${isA2V3 ? '["", "", ""]' : normalizedLevel === "a2" ? '["", ""]' : '[""]'},
			${normalizedLevel === "a2" || isA1V5 ? `"blankFeedback": ${isA2V3 ? '["", "", ""]' : '["", ""]'},` : ""}
			"speaker": "",
			"transcript": "",
			"scene": "",
			"audioUrl": ""
		},
${isV6V4 ? `
		{
			"id": 2,
			"dialogueLineId": 2,
			"type": "arrangeWords",
			"instruction": "Sắp xếp các từ thành câu đúng.",
			"explanation": "",
			"localized": {
				"title": { "vi": "", "en": "" },
				"instruction": { "vi": "Sắp xếp các từ thành câu đúng.", "en": "Put the words in the correct order." },
				"explanation": { "vi": "", "en": "" }
			},
			"words": ["", "", "", ""],
			"answer": "",
			"speaker": "",
			"transcript": "",
			"scene": "",
			"audioUrl": ""
		},
` : ""}
		{
			"id": 2,
			"dialogueLineId": 1,
			"type": "multipleChoice",
			"question": "",
			"localized": {
				"title": { "vi": "", "en": "" },
				"instruction": { "vi": "", "en": "" },
				"question": { "vi": "", "en": "" },
				"optionFeedback": [{ "vi": "", "en": "" }, { "vi": "", "en": "" }, { "vi": "", "en": "" }, { "vi": "", "en": "" }],
				"options": [
					{ "vi": "", "en": "" },
					{ "vi": "", "en": "" },
					{ "vi": "", "en": "" },
					{ "vi": "", "en": "" }
				]
			},
			${a1McCategoryField}
			${isA1V5 || normalizedLevel === "a2" ? '"quizType": "comprehension",\n\t\t\t"showGrammarBeforeQuestion": false,' : ""}
			${normalizedLevel === "a1" ? '"mcTarget": "",' : ""}
			"options": ["", "", "", ""],
			"optionFeedback": ["", "", "", ""],
			"answer": "",
			"speaker": "",
			"transcript": "",
			"scene": "",
			"audioUrl": ""
		},

		{
			"id": 3,
			"type": "dialogueCloze",
			${normalizedLevel === "a2" && !isA2V4 ? '"distractors": [""],' : ""}
			"localized": {
				"title": { "vi": "", "en": "" },
				"instruction": { "vi": "", "en": "" }
			},
			"lines": [
				{
					"dialogueLineId": 1,
					"speaker": "",
					"parts": [
						"",
						{
							"id": "1",
							"blank": ""
						},
						""
					]
				}
			]
		}
	],

	"grammarNotes": [
		{
			"title": "",
			"explanation": "",
			"localized": {
				"title": { "vi": "", "en": "" },
				"explanation": { "vi": "", "en": "" }
			},
			"example": ""
		}
	]
}
`;
}
