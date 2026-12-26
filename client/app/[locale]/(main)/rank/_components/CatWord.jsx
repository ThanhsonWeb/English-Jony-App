"use client";

import { useState } from "react";
import { useVocabularyResource } from "@/app/_lib/useStudyResources";
import { selectReviewWords } from "@/app/_lib/vocabulary.mjs";
import styles from "../study-tree.module.css";

// The cat quizzes the learner with words from their own notebook: tap for the meaning, tap again for the next word.
export default function CatWord({ userId, t }) {
	const { data } = useVocabularyResource(userId);
	const [start] = useState(Math.random);
	const [step, setStep] = useState(0);
	const [shown, setShown] = useState(false);
	const words = data ? selectReviewWords(data, { global: true }) : [];
	if (!words.length) return null;
	const word = words[(Math.floor(start * words.length) + step) % words.length];

	function tap() {
		if (shown) setStep(value => value + 1);
		setShown(!shown);
	}

	return (
		<button type="button" className={styles.bubble} data-shown={shown || undefined} aria-live="polite" onClick={tap}>
			{shown ? <span>{word.vietnamese}</span> : <span lang="en">{word.english}?</span>}
			<span className="sr-only"> {t(shown ? "treeWordNext" : "treeWordShow")}</span>
		</button>
	);
}
