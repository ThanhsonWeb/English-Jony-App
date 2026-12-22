"use client";
import { useEffect, useRef, useState } from "react";
import { BookOpen, Folder, Languages, Loader2, Pencil, Plus, Quote, Volume2, X } from "lucide-react";
import { useWordPronunciation } from "@/app/_lib/useWordPronunciation.mjs";
import styles from "../wordlist.module.css";

export function WordDialog({ word, onClose, onSave, t, categoryOptions = [], defaultCategory = "" }) {
	const dialog = useRef(null);
	const englishInput = useRef(null);
	const { play } = useWordPronunciation();
	const latestEnglish = useRef(word?.english?.trim() || "");
	const manuallyEdited = useRef({ vietnamese: false, pronunciation: false, example: false });
	const [fields, setFields] = useState({
		english: word?.english || "",
		vietnamese: word?.vietnamese || "",
		pronunciation: word?.pronunciation || "",
		example: word?.example || "",
		exampleVietnamese: word?.exampleVietnamese || "",
	});
	// Topic for a word the learner adds: starts as the topic they are viewing. Lesson words keep their lesson's topic.
	const canPickCategory = !word?.source?.lessonId && categoryOptions.length > 0;
	const [category, setCategory] = useState(word ? word.category || "" : defaultCategory);
	const [lookupState, setLookupState] = useState("idle");
	const [lookupRequest, setLookupRequest] = useState(0);
	const [ipaOpen, setIpaOpen] = useState(false);
	const [exampleOpen, setExampleOpen] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const [suggestions, setSuggestions] = useState([]);
	const [highlighted, setHighlighted] = useState(-1);
	useEffect(() => {
		dialog.current.showModal();
		if (!word) englishInput.current.focus();
	}, [word]);
	useEffect(() => {
		if (word || !fields.english.trim()) return;
		const english = fields.english.trim();
		const controller = new AbortController();
		// Fill the form without overwriting anything the learner typed.
		const fill = (found) => setFields((current) => ({
			...current,
			vietnamese: manuallyEdited.current.vietnamese
				? current.vietnamese : found.vietnamese || current.vietnamese,
			pronunciation: manuallyEdited.current.pronunciation
				? current.pronunciation : found.pronunciation || current.pronunciation,
			example: manuallyEdited.current.example
				? current.example : found.example || current.example,
		}));
		const timer = setTimeout(async () => {
			let local = {};
			try {
				// The built-in dictionary is instant and free; loaded only when needed.
				const { lookupLearnerWord } = await import("@/app/_lib/dictionary/lookupWord.js");
				const entry = lookupLearnerWord(english);
				const meaning = entry?.primaryMeaning || entry?.meaning;
				if (meaning) local = { vietnamese: meaning, pronunciation: entry.pron?.[0] || "", example: entry.example || "" };
				if (controller.signal.aborted) return;
				if (local.vietnamese) fill(local);
				// Nothing left to ask the server for.
				if (local.vietnamese && local.pronunciation && local.example) {
					setLookupState("idle");
					return;
				}
				const response = await fetch(
					`/api/v1/dictionary/${encodeURIComponent(english)}${local.vietnamese ? "?translate=0" : ""}`,
					{ credentials: "include", signal: controller.signal },
				);
				if (!response.ok) throw new Error("lookup failed");
				const { data } = await response.json();
				if (controller.signal.aborted || latestEnglish.current !== english) return;
				fill({
					vietnamese: local.vietnamese || data?.vietnamese,
					pronunciation: local.pronunciation || data?.pronunciation,
					example: local.example || data?.example,
				});
				const missingMeaning = !local.vietnamese && !data?.vietnamese && !manuallyEdited.current.vietnamese;
				setLookupState(missingMeaning ? "error" : "idle");
			} catch {
				// A missing example is not worth an error when the meaning is already there.
				if (!controller.signal.aborted) setLookupState(local.vietnamese ? "idle" : "error");
			}
		}, 400);
		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	}, [fields.english, word, lookupRequest]);
	function closeSuggestions() {
		setSuggestions([]);
		setHighlighted(-1);
	}
	async function suggest(value) {
		try {
			const { suggestWords } = await import("@/app/_lib/dictionary/lookupWord.js");
			if (latestEnglish.current !== value) return;
			const matches = suggestWords(value);
			// Nothing left to suggest once the only match is what was typed.
			setSuggestions(matches.length === 1 && matches[0].word === value.toLowerCase() ? [] : matches);
			setHighlighted(-1);
		} catch {
			// Suggestions are optional; typing the whole word still works.
		}
	}
	function chooseSuggestion(value) {
		// Same word as typed: nothing changes, so the lookup effect would never re-run and the spinner would hang.
		if (value === fields.english) {
			closeSuggestions();
			return;
		}
		changeField({ target: { name: "english", value } });
		closeSuggestions();
	}
	function handleWordKeys(event) {
		if (!suggestions.length || event.nativeEvent.isComposing) return;
		const last = suggestions.length - 1;
		if (event.key === "ArrowDown") setHighlighted((current) => (current >= last ? 0 : current + 1));
		else if (event.key === "ArrowUp") setHighlighted((current) => (current <= 0 ? last : current - 1));
		else if (event.key === "Enter" && highlighted >= 0) chooseSuggestion(suggestions[highlighted].word);
		else if (event.key === "Escape") closeSuggestions();
		else return;
		// Also keeps Escape from closing the whole dialog.
		event.preventDefault();
	}
	function changeField(event) {
		const { name, value } = event.target;
		if (name === "english") {
			latestEnglish.current = value.trim();
			setLookupState(!word && value.trim() ? "loading" : "idle");
			setFields((current) => ({
				...current,
				english: value,
				...(word ? {} : {
					vietnamese: manuallyEdited.current.vietnamese ? current.vietnamese : "",
					pronunciation: manuallyEdited.current.pronunciation ? current.pronunciation : "",
					example: manuallyEdited.current.example ? current.example : "",
					exampleVietnamese: manuallyEdited.current.exampleVietnamese ? current.exampleVietnamese : "",
				}),
			}));
			return;
		}
		manuallyEdited.current[name] = true;
		setFields((current) => ({ ...current, [name]: value }));
	}
	const english = fields.english.trim();
	const canSave = Boolean(english && fields.vietnamese.trim());
	const showExample = exampleOpen || Boolean(fields.example);
	// Values the dictionary filled in (not typed by the learner) get a small tag so it is clear they can be edited.
	const meaningAuto = !word && Boolean(fields.vietnamese) && !manuallyEdited.current.vietnamese;
	const exampleAuto = !word && Boolean(fields.example) && !manuallyEdited.current.example;
	function playWord() {
		// The stored audio only matches the word it was saved with.
		play({ english, audioUrl: english === word?.english?.trim() ? word.audioUrl : undefined });
	}
	async function submit(event) {
		event.preventDefault();
		if (busy) return;
		const body = { ...fields };
		for (const key of Object.keys(body)) body[key] = body[key].trim();
		if (canPickCategory) body.category = category || null;
		if (!body.english || !body.vietnamese) return;
		setBusy(true);
		setError("");
		try {
			await onSave(body);
			onClose();
		} catch (error) {
			setError(t(error.code === "duplicateVocabulary" ? "duplicateWord" : "saveError"));
			setBusy(false);
		}
	}
	return (
		<dialog
			ref={dialog}
			className={`${styles.dialog} ${styles.wordDialog}`}
			onCancel={(event) => {
				if (busy) event.preventDefault();
				else onClose();
			}}
			aria-labelledby="word-dialog-title"
		>
			<form onSubmit={submit}>
				<div className={styles.dialogHeading}>
					<div>
						<span className={styles.wordChip}>{t("wordChip")}</span>
						<h2 id="word-dialog-title">{t(word ? "editTitle" : "addWord")}</h2>
						<p>{t("addWordSubtitle")}</p>
					</div>
					<button
						type="button"
						disabled={busy}
						onClick={onClose}
						aria-label={t("close")}
						className={styles.dialogClose}
					>
						<X size={20} />
					</button>
				</div>
				<div className={styles.wordCard}>
				<div className={styles.field}>
					<label htmlFor="word-english"><span className={styles.fieldIcon} aria-hidden="true"><BookOpen size={15} /></span>{t("wordOrPhrase")}</label>
					<div className={styles.wordInput}>
						<input ref={englishInput} id="word-english" name="english" value={fields.english} placeholder={t("wordPlaceholder")} onChange={(event) => { changeField(event); if (!word) suggest(event.target.value.trim()); }} onKeyDown={handleWordKeys} onBlur={closeSuggestions} required maxLength={500} disabled={busy} autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={suggestions.length > 0} aria-controls="word-suggestions" aria-activedescendant={highlighted >= 0 ? `word-suggestion-${highlighted}` : undefined} />
						<div className={styles.wordInputActions}>
							{lookupState === "loading" && <span role="status" aria-label={t("lookingUpWord")}><Loader2 size={18} className="animate-spin" aria-hidden="true" /></span>}
							{english && <button type="button" onClick={playWord} aria-label={t("playWord", { word: english })} title={t("playWord", { word: english })}><Volume2 size={18} aria-hidden="true" /></button>}
						</div>
						{suggestions.length > 0 && (
							<ul id="word-suggestions" role="listbox" aria-label={t("suggestions")} className={styles.suggestions}>
								{suggestions.map((item, index) => (
									// mousedown is prevented so the input keeps focus until the click lands.
									<li key={item.word} id={`word-suggestion-${index}`} role="option" aria-selected={index === highlighted} onMouseDown={(event) => event.preventDefault()} onMouseEnter={() => setHighlighted(index)} onClick={() => chooseSuggestion(item.word)}>
										<strong>{item.word}</strong>
										<span>{item.meaning}</span>
									</li>
								))}
							</ul>
						)}
					</div>
				</div>
				{ipaOpen ? (
					<label className={styles.field}>{t("ipa")}<input name="pronunciation" value={fields.pronunciation} placeholder="/ˈlɪs.ən/" onChange={changeField} maxLength={500} disabled={busy} autoComplete="off" autoFocus /></label>
				) : english && (
					<button type="button" className={styles.inlineAction} disabled={busy} onClick={() => setIpaOpen(true)} aria-label={t(fields.pronunciation ? "editIpa" : "addIpa")}>
						{fields.pronunciation ? <><span data-testid="word-ipa">{fields.pronunciation}</span><Pencil size={13} aria-hidden="true" /></> : <><Plus size={14} aria-hidden="true" />{t("addIpa")}</>}
					</button>
				)}
				{lookupState === "error" && (
					<p className={styles.lookupHint} role="status">
						{t("lookupUnavailable")}{" "}
						<button type="button" className={styles.retryLookup} disabled={busy} onClick={() => { setLookupState("loading"); setLookupRequest((current) => current + 1); }}>{t("retryLookup")}</button>
					</p>
				)}
				</div>
				<div className={styles.wordCard} data-accent="meaning">
				<label className={styles.field}>
					<span className={styles.fieldIcon} aria-hidden="true"><Languages size={15} /></span>{t("vietnameseMeaning")}{meaningAuto && <em className={styles.autoTag}>{t("autoFilled")}</em>}
					<input name="vietnamese" value={fields.vietnamese} placeholder={t("meaningPlaceholder")} onChange={changeField} required maxLength={500} disabled={busy} autoComplete="off" />
				</label>
				</div>
				<div className={showExample ? styles.wordCard : undefined} data-accent="example">
				{showExample ? (
					<>
					<label className={styles.field}>
						<span className={styles.fieldIcon} aria-hidden="true"><Quote size={15} /></span>{t("example")} <small>({t("optional")})</small>{exampleAuto && <em className={styles.autoTag}>{t("autoFilled")}</em>}
						<textarea name="example" value={fields.example} placeholder={t("examplePlaceholder")} onChange={(event) => { setExampleOpen(true); changeField(event); }} maxLength={2000} disabled={busy} rows={2} autoFocus={exampleOpen && !fields.example} />
					</label>
					</>
				) : (
					<button type="button" className={styles.inlineAction} disabled={busy} onClick={() => setExampleOpen(true)}>
						<Plus size={14} aria-hidden="true" />{t("addExample")}
					</button>
				)}
				</div>
				{canPickCategory && (
					<label className={styles.categoryPick}>
						<Folder size={15} aria-hidden="true" />
						{t("saveInto")}
						<select value={category} onChange={(event) => setCategory(event.target.value)} disabled={busy}>
							<option value="">{t("customWords")}</option>
							{categoryOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
						</select>
					</label>
				)}
				{error && <p role="alert">{error}</p>}
					{!canSave && !busy && <p className={styles.saveHint}>{t("saveHint")}</p>}
				<div className={styles.dialogActions}>
					<button
						type="button"
						disabled={busy}
						onClick={onClose}
						className={styles.secondary}
					>
						{t("cancel")}
					</button>
					<button disabled={busy || !canSave} className={styles.primary}>
						{t(busy ? "saving" : "save")}
					</button>
				</div>
			</form>
		</dialog>
	);
}

export function DeleteDialog({ word, onClose, onDelete, t }) {
	const dialog = useRef(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	useEffect(() => {
		dialog.current.showModal();
	}, []);
	return (
		<dialog
			ref={dialog}
			className={styles.dialog}
			onCancel={(event) => {
				if (busy) event.preventDefault();
				else onClose();
			}}
			aria-labelledby="delete-title"
		>
			<h2 id="delete-title">{t("deleteTitle", { word: word.english })}</h2>
			<p>{t("deleteBody")}</p>
			{error && <p role="alert">{error}</p>}
			<div className={styles.dialogActions}>
				<button disabled={busy} className={styles.secondary} onClick={onClose}>
					{t("cancel")}
				</button>
				<button
					disabled={busy}
					className={styles.primary}
					onClick={async () => {
						setBusy(true);
						try {
							await onDelete(word._id);
							onClose();
						} catch {
							setError(t("deleteError"));
							setBusy(false);
						}
					}}
				>
					{t("remove")}
				</button>
			</div>
		</dialog>
	);
}
