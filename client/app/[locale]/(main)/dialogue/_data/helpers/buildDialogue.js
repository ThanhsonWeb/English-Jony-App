export function normalizeGrammarSentence(value = "") {
	return value
		.trim()
		.toLocaleLowerCase("en")
		.replace(/[’‘]/g, "'")
		.replace(/\s+/g, " ");
}

function reconstructFillBlankSentence(task) {
	if (Array.isArray(task.parts) && Array.isArray(task.answers)) {
		return task.parts.reduce(
			(sentence, part, index) =>
				sentence + part + (task.answers[index] || ""),
			"",
		);
	}

	if (
		typeof task.sentenceBefore === "string" &&
		typeof task.sentenceAfter === "string" &&
		task.answer
	) {
		return task.sentenceBefore + task.answer + task.sentenceAfter;
	}

	if (!task.question) return "";

	let answerIndex = 0;
	const answers = Array.isArray(task.answers) ? task.answers : [task.answer];
	return task.question.replace(
		/_{3,}/g,
		() => answers[answerIndex++] || "",
	);
}

export function findGrammarNoteForTask(draft, task) {
	const taskSentences = task.type === "fillBlank"
		? [reconstructFillBlankSentence(task), task.transcript]
		: [task.transcript];
	const normalizedQuestions = taskSentences
		.filter(Boolean)
		.map(normalizeGrammarSentence);
	if (normalizedQuestions.length === 0) return undefined;

	return draft.grammarNotes?.find((note) => {
		const englishExample = note.example?.split(/[=—]/)[0] || "";
		return normalizedQuestions.includes(normalizeGrammarSentence(englishExample));
	});
}

export function buildGeneratedDialogueTasks(draft, characterImages) {
	const dialogueOrder = new Map(
		draft.dialogue.map((line, index) => [line.audioUrl, index]),
	);

	const tasks = draft.tasks
		.map((task) => {
			if (task.type === "dialogueCloze") {
				return {
					...task,
					id: String(task.id),
					grammar: findGrammarNoteForTask(draft, task),
				};
			}

			const dialogueLine = draft.dialogue.find(
				(line) => line.audioUrl === task.audioUrl,
			);
			const sharedFields = {
				...task,
				id: String(task.id),
				scene: dialogueLine?.scene ?? task.scene ?? draft.metadata.scene,
				character: dialogueLine
					? {
							name: dialogueLine.speaker,
							image: characterImages[dialogueLine.speaker],
						}
					: undefined,
				transcript: dialogueLine?.text,
				grammar: findGrammarNoteForTask(draft, task),
				instructionGrammar: task.showGrammarBeforeQuestion ? findGrammarNoteForTask(draft, task) : undefined,
			};

			// Questions that need context play several lines in a row, each with its own speaker.
			if (task.playLineIds?.length > 1) {
				sharedFields.clips = task.playLineIds.map((lineId) => {
					const line = draft.dialogue.find((item) => String(item.id) === String(lineId));
					return { audioUrl: line.audioUrl, transcript: line.text, translation: line.translation, line,
						character: { name: line.speaker, image: characterImages[line.speaker] } };
				});
			}

			if (task.type !== "fillBlank") return sharedFields;
			if (
				(Array.isArray(task.parts) && Array.isArray(task.answers)) ||
				(typeof task.sentenceBefore === "string" &&
					typeof task.sentenceAfter === "string")
			) {
				return sharedFields;
			}

			const [sentenceBefore = "", sentenceAfter = ""] =
				task.question.split(/_{3,}/);
			return {
				...sharedFields,
				sentenceBefore,
				sentenceAfter,
			};
		});

	const level = String(draft.metadata?.level || "").toLowerCase();
	const legacyTasks = level === "a2"
		? tasks
		: tasks.sort((a, b) => {
			if (a.type === "dialogueCloze") {
				return b.type === "dialogueCloze" ? 0 : 1;
			}
			if (b.type === "dialogueCloze") return -1;

			return dialogueOrder.get(a.audioUrl) - dialogueOrder.get(b.audioUrl);
		})
		.map((task, index) => ({ ...task, id: String(index + 1) }));
	const lineOrder = new Map(draft.dialogue.map((line, index) => [String(line.id), index]));
	const shownNotes = new Set();
	return legacyTasks.sort((a, b) => {
		if (a.type === "dialogueCloze") return b.type === "dialogueCloze" ? 0 : 1;
		if (b.type === "dialogueCloze") return -1;
		const aOrder = lineOrder.get(String(a.dialogueLineId)) ?? dialogueOrder.get(a.audioUrl) ?? Infinity;
		const bOrder = lineOrder.get(String(b.dialogueLineId)) ?? dialogueOrder.get(b.audioUrl) ?? Infinity;
		if (aOrder !== bOrder) return aOrder - bOrder;
		// Within one line: fillBlank, then arrangeWords, then multipleChoice.
		const typeOrder = { fillBlank: 0, arrangeWords: 1 };
		return (typeOrder[a.type] ?? 2) - (typeOrder[b.type] ?? 2);
	}).map((task, index) => {
		const grammar = task.grammar;
		const firstOccurrence = grammar && !shownNotes.has(grammar);
		if (firstOccurrence) shownNotes.add(grammar);
		return { ...task, id: String(index + 1), grammar: firstOccurrence ? grammar : undefined };
	});
}

export function buildGeneratedDialogue(draft, characterImages, media = {}) {
	const dialogue = draft.dialogue.map((dialogueLine) => ({
		...dialogueLine,
		scene:
			media.scenes?.[dialogueLine.speaker] ??
			dialogueLine.scene ??
			media.scene,
	}));

	return {
		...draft,
		dialogue,
		id: draft.metadata.dialogueId,
		thumbnail: draft.metadata.thumbnail,
		title: draft.metadata.title,
		description: draft.metadata.situation,
		...(draft.metadata.localized ? {
			localized: {
				title: draft.metadata.localized.title,
				description: draft.metadata.localized.description,
			},
		} : {}),
		scene: draft.metadata.scene,
		characters: characterImages,
		tasks: buildGeneratedDialogueTasks(
			{ ...draft, dialogue },
			characterImages,
		),
	};
}
