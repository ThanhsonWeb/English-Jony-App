"use client";

import { useState, useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import {
	Search,
	Filter,
	ArrowLeft,
	RotateCcw,
	LayoutList,
	LayoutGrid,
	BookPlus,
	Tag,
	Languages,
	NotebookText,
	Sparkles,
	X,
} from "lucide-react";
import Word from "@/app/_components/Word.jsx";
import MobileDialogOverlay from "@/app/_components/MobileDialogOverlay";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import Loading from "@/app/_components/loading";
import { useTranslations } from "next-intl";
import { getWordStatus, isReviewDue as reviewDue, matchesWordStatus } from "@/app/_lib/vocabulary.mjs";
import { mutateVocabulary } from "@/app/_lib/vocabularyMutation.mjs";
import { useVocabularyResource } from "@/app/_lib/useStudyResources";
import { useCachedResource } from "@/app/_lib/useCachedResource";
import { useAuth } from "@/app/_contexts/AuthContext";
import { createLatestDictionaryLookup, lookupDictionaryWord } from "@/app/_lib/latestDictionaryLookup.mjs";
import { DeleteDialog } from "../_components/WordDialogs";

export default function WordPage() {
	const t = useTranslations("WordlistDetail");
	const notebookT = useTranslations("Notebook");
	const { user, loading: authLoading } = useAuth();
	const userId = user?._id || user?.id;
	// state
	const [viewMode, setViewMode] = useState("list");
	const [suggestions, setSuggestions] = useState([]);
	const [isOpen, setIsOpen] = useState(false);
	const [deleting, setDeleting] = useState(null);
	const [openWordMenu, setOpenWordMenu] = useState(null);
	const [masteredPending, setMasteredPending] = useState({});
	const [masteredError, setMasteredError] = useState(false);
	const [getPartsOfSpeech, setGetPartsOfSpeech] = useState(null);
	useEffect(() => {
		import("@/app/_lib/dictionary/lookupWord.js")
			.then(module => setGetPartsOfSpeech(() => module.partsOfSpeech))
			.catch(() => {});
	}, []);
	useEffect(() => {
		if (!openWordMenu) return undefined;
		function onPointerDown(event) {
			if (!event.target.closest("[data-topic-word-menu]")) setOpenWordMenu(null);
		}
		function onKeyDown(event) {
			if (event.key === "Escape") {
				document.querySelector('[data-topic-word-menu] button[aria-expanded="true"]')?.focus();
				setOpenWordMenu(null);
			}
		}
		document.addEventListener("pointerdown", onPointerDown);
		window.addEventListener("keydown", onKeyDown);
		return () => {
			document.removeEventListener("pointerdown", onPointerDown);
			window.removeEventListener("keydown", onKeyDown);
		};
	}, [openWordMenu]);
	const { topicId } = useParams();
	const { data: cachedWords, loading: queryLoading } = useVocabularyResource(userId, topicId, !authLoading);
	const words = cachedWords || [];
	const loading = authLoading || queryLoading;
	const { data: wordList = [] } = useCachedResource({ userId: "public", key: "english-words", staleTime: Infinity,
		fetcher: async () => { const response = await fetch("/data/english_words.json"); if (!response.ok) throw new Error("loadError"); return response.json(); } });
	const [english, setEnglish] = useState("");
	const [vietnamese, setVietnamese] = useState("");
	const [example, setExample] = useState("");
	const [pronunciation, setPronunciation] = useState("");
	const [isLookingUp, setIsLookingUp] = useState(false);
	const [lookupError, setLookupError] = useState(false);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState("");
	const submittingRef = useRef(false);
	const [dictionaryLookup] = useState(() => createLatestDictionaryLookup({
		lookup: lookupDictionaryWord,
		onResult(data) {
			setVietnamese(data.vietnamese || "");
			setExample(data.example || "");
			setPronunciation(data.pronunciation || "");
		},
		onError: setLookupError,
		onLoading: setIsLookingUp,
	}));
	useEffect(() => () => dictionaryLookup.cancel(false), [dictionaryLookup]);
	function clearLookupFields() {
		setVietnamese("");
		setExample("");
		setPronunciation("");
	}
	function closeAddWord() {
		dictionaryLookup.cancel();
		setIsOpen(false);
	}
	// Searching
	const searchParams = useSearchParams();
	const router = useRouter();
	const search = searchParams.get("search") || "";
	const status = searchParams.get("status") || "all";
	const now = new Date();

	const isReviewDue = (word) => reviewDue(word, now);
	const getWordPriority = (word) => {
		if (isReviewDue(word)) return 2;
		if (getWordStatus(word, now) === "new") return 1;
		return 0;
	};

	const filteredWords = words
		.filter((word) => {
			const matchesSearch = word.english
				.toLowerCase()
				.includes(search.toLowerCase());

			const matchesStatus = matchesWordStatus(word, status, now);

			return matchesSearch && matchesStatus;
		})
		.sort((a, b) => {
			const priorityDifference = getWordPriority(b) - getWordPriority(a);

			if (priorityDifference !== 0) return priorityDifference;

			return 0;
		});

	// pagination
	const [page, setCurrentPage] = useState(1);
	const wordsPerPage = 5;
	const totalPages = Math.max(
		1,
		Math.ceil(filteredWords.length / wordsPerPage),
	);
	const currentPage = Math.min(page, totalPages);
	if (page > totalPages) setCurrentPage(totalPages);
	const indexOfLastWord = currentPage * wordsPerPage;
	const indexOfFirstWord = indexOfLastWord - wordsPerPage;
	const currentWords = filteredWords.slice(indexOfFirstWord, indexOfLastWord);
	const newWordCount = words.filter((word) => getWordStatus(word, now) === "new").length;
	const reviewWordCount = words.filter(isReviewDue).length;
	// New words are also due, so "learning" is every word not due yet.
	const learningWordCount = words.length - reviewWordCount;

	function handleViewModeChange(mode) {
		setViewMode(mode);
		localStorage.setItem("studyjony-word-view", mode);
	}

	useEffect(() => {
		const savedViewMode = localStorage.getItem("studyjony-word-view");

		if (savedViewMode !== "list" && savedViewMode !== "card") return;

		const timer = setTimeout(() => setViewMode(savedViewMode), 0);
		return () => clearTimeout(timer);
	}, []);

	// create suggestions locally
	function handleEnglishChange(e) {
		const value = e.target.value;
		if (value !== english) {
			dictionaryLookup.cancel();
			clearLookupFields();
		}

		setEnglish(value);

		const search = value.trim().toLowerCase();

		if (search.length < 2) {
			setSuggestions([]);
			return;
		}

		const matches = wordList
			.filter((word) => word.startsWith(search))
			.slice(0, 6);

		setSuggestions(matches);
	}

	async function handleSelectWord(word) {
		setEnglish(word);
		setSuggestions([]);
		clearLookupFields();
		await dictionaryLookup.run(word);
	}

	async function handleSubmit(e) {
		e.preventDefault();
		if (isLookingUp || submittingRef.current) return;
		submittingRef.current = true;
		setIsSubmitting(true);
		setSubmitError("");
		try {
			await mutateVocabulary({ userId, topicId,
				method: "POST",
				body: {
					english,
					vietnamese,
					example,
					pronunciation,
					topic: topicId, // Crucial: link the word to the topic!
				},
			});
				setEnglish("");
				setVietnamese("");
				setExample("");
				closeAddWord();
		} catch (err) {
			setSubmitError(t("form.addError"));
			console.error(err);
		} finally {
			submittingRef.current = false;
			setIsSubmitting(false);
		}
	}

	async function handleDelete(id) {
		await mutateVocabulary({ userId, id, topicId, method: "DELETE" });
	}
	async function toggleMastered(word) {
		if (masteredPending[word._id] !== undefined) return;
		const next = word.status !== true;
		setMasteredPending(previous => ({ ...previous, [word._id]: next }));
		setMasteredError(false);
		try {
			await mutateVocabulary({ userId, id: word._id, topicId, method: "PATCH", body: { status: next } });
		} catch {
			setMasteredError(true);
		} finally {
			setMasteredPending(previous => { const { [word._id]: _done, ...rest } = previous; return rest; });
		}
	}
	async function handleFix(
		id,
		updatedEnglish,
		updatedVietnamese,
		updatedExample,
	) {
		try {
			await mutateVocabulary({ userId, id, topicId,
				method: "PATCH",
				body: {
					english: updatedEnglish,
					vietnamese: updatedVietnamese,
					example: updatedExample,
				},
			});
		} catch (error) {
			console.log(error);
		}
	}
	if (loading) return <Loading />;

	return (
		<div className="min-h-screen px-4 py-6 font-sans text-slate-100 sm:px-8 sm:py-10">
			<div className="mx-auto w-full max-w-6xl space-y-6">
				<section className="relative overflow-hidden rounded-3xl border border-slate-700/70 bg-[#0c1525] p-6 shadow-[0_8px_24px_rgba(16,35,31,0.08)] dark:shadow-[0_28px_80px_rgba(0,0,0,0.32)] sm:p-8">
					<div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#101b30] via-[#0b1726] to-[#07191d]" />
					<div className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full bg-emerald-400/10 opacity-0 blur-[100px] dark:opacity-100" />
					<div className="pointer-events-none absolute bottom-0 right-0 h-[72%] w-[75%] bg-[#0b1a2b]/75 [clip-path:polygon(0_100%,18%_58%,29%_73%,43%_34%,58%_67%,73%_18%,100%_65%,100%_100%)] sm:w-[62%]" />
					<div className="pointer-events-none absolute bottom-0 right-0 h-[58%] w-[82%] bg-[#081322]/90 [clip-path:polygon(0_100%,17%_53%,31%_76%,48%_40%,61%_68%,77%_28%,100%_63%,100%_100%)] sm:w-[68%]" />
					<div className="pointer-events-none absolute bottom-0 right-0 h-[38%] w-full bg-[#050c18] [clip-path:polygon(0_100%,0_80%,13%_48%,27%_72%,42%_34%,58%_69%,72%_38%,86%_61%,100%_30%,100%_100%)] sm:w-[78%]" />
					<div className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-emerald-400 via-emerald-500/60 to-transparent" />
					<div className="pointer-events-none absolute inset-x-10 bottom-0 h-px bg-gradient-to-r from-transparent via-emerald-400/35 to-transparent" />
					<div className="relative">
						<Link
							href="/wordlist"
							aria-label={t("back")}
							title={t("back")}
							className="absolute right-0 top-0 grid h-11 w-11 place-items-center rounded-xl border border-slate-700/70 bg-slate-950/25 text-slate-400 transition hover:border-emerald-400/40 hover:bg-emerald-500/10 hover:text-emerald-300 sm:right-44"
						>
							<ArrowLeft size={18} />
						</Link>
						<p className="pr-14 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400 sm:pr-0">
							{t("eyebrow")}
						</p>
						<h1 className="mt-2 pr-14 text-3xl font-bold tracking-tight text-white sm:pr-0 sm:text-4xl">
							{t("title")}
						</h1>
						<p className="mt-3 max-w-xl text-sm leading-6 text-slate-400 sm:text-base">
							{t("subtitle")}
						</p>
						<button
							onClick={() => router.push(`/wordlist/${topicId}/learn`)}
							disabled={words.length === 0}
							className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-emerald-950 shadow-[0_10px_30px_rgba(16,185,129,0.18)] transition hover:-translate-y-0.5 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40 sm:absolute sm:right-0 sm:top-0 sm:mt-0"
						>
							<RotateCcw size={18} />
							{t("start")}
						</button>

						<div className="mt-7 grid max-w-2xl grid-cols-2 gap-y-5 border-t border-slate-700/60 pt-5 sm:grid-cols-4 sm:gap-y-0">
							<div className="px-1 sm:pr-6">
								<p className="text-xl font-bold text-white">{words.length}</p>
								<p className="mt-0.5 text-xs text-slate-500">{t("total")}</p>
							</div>
							<div className="border-l border-slate-700/60 pl-5 sm:px-6">
								<p className="text-xl font-bold text-emerald-300">{newWordCount}</p>
								<p className="mt-0.5 text-xs text-slate-500">{t("new")}</p>
							</div>
							<div className="px-1 sm:border-l sm:border-slate-700/60 sm:px-6">
								<p className="text-xl font-bold text-sky-300">{learningWordCount}</p>
								<p className="mt-0.5 text-xs text-slate-500">{t("learning")}</p>
							</div>
							<div className="border-l border-slate-700/60 pl-5 sm:px-6">
								<p className="text-xl font-bold text-amber-300">{reviewWordCount}</p>
								<p className="mt-0.5 text-xs text-slate-500">{t("review")}</p>
							</div>
						</div>
					</div>
				</section>

				{/* Search & Actions */}
				<div className="flex flex-col gap-3 rounded-2xl border border-slate-800/80 bg-[#0d1525]/80 p-3 shadow-sm dark:shadow-lg sm:flex-row sm:items-center sm:justify-between sm:gap-4">
					{/* Search */}
					<div className="relative w-full sm:max-w-md sm:flex-1">
						<Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />

						<input
							type="text"
							value={search}
							onChange={(e) => {
								const params = new URLSearchParams(searchParams.toString());

								params.set("search", e.target.value);
								setCurrentPage(1);

								router.push(`?${params.toString()}`);
							}}
							placeholder={t("search")}
							className="w-full rounded-xl border border-slate-700/70 bg-[#080f1d] py-3 pl-10 pr-4 text-sm text-slate-200 outline-none transition placeholder:text-slate-600 focus:border-emerald-500/70 focus:ring-4 focus:ring-emerald-500/10"
						/>
					</div>

					<div className="flex w-full flex-wrap items-center gap-3 sm:w-auto sm:flex-nowrap">
						{/* Filter */}
						<div className="relative flex-1 sm:flex-none">
							<select
								value={status}
								onChange={(e) => {
									const params = new URLSearchParams(searchParams.toString());

									params.set("status", e.target.value);
									setCurrentPage(1);

									router.push(`?${params.toString()}`);
								}}
								className="w-full appearance-none rounded-xl border border-slate-700/70 bg-[#080f1d] py-3 pl-9 pr-8 text-sm text-slate-300 outline-none focus:border-emerald-500/70"
							>
								<option value="all">{t("all")}</option>
								<option value="new">{t("new")}</option>
								<option value="learning">{t("learning")}</option>
								<option value="review">{t("review")}</option>
							</select>

							<Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
						</div>

						<div className="flex shrink-0 items-center rounded-xl border border-slate-700/70 bg-[#080f1d] p-1 max-sm:hidden">
							<button
								type="button"
								onClick={() => handleViewModeChange("list")}
								aria-label={t("listView")}
								title={t("listView")}
								className={`rounded-lg p-2 transition-colors max-md:inline-flex max-md:h-11 max-md:w-11 max-md:items-center max-md:justify-center ${
									viewMode === "list"
										? "bg-emerald-500 text-emerald-950"
										: "text-slate-500 hover:bg-slate-800 hover:text-slate-200"
								}`}
							>
								<LayoutList className="h-4 w-4" />
							</button>

							<button
								type="button"
								onClick={() => handleViewModeChange("card")}
								aria-label={t("cardView")}
								title={t("cardView")}
								className={`rounded-lg p-2 transition-colors max-md:inline-flex max-md:h-11 max-md:w-11 max-md:items-center max-md:justify-center ${
									viewMode === "card"
										? "bg-emerald-500 text-emerald-950"
										: "text-slate-500 hover:bg-slate-800 hover:text-slate-200"
								}`}
							>
								<LayoutGrid className="h-4 w-4" />
							</button>
						</div>

						<div className="flex-1 sm:flex-none">
							<button
								onClick={() => isOpen ? closeAddWord() : setIsOpen(true)}
								className="min-h-11 flex-1 cursor-pointer whitespace-nowrap rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 text-sm font-semibold text-emerald-300 transition hover:border-emerald-400/50 hover:bg-emerald-500/15 hover:text-emerald-200 active:scale-[0.98] sm:flex-none"
							>
								{t("addNew")}
							</button>
						</div>

						{/* Form Modal */}
						{isOpen && (
							<MobileDialogOverlay labelledBy="topic-add-word-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
								<form
									onSubmit={handleSubmit}
									className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-violet-500/35 bg-[#0b1022] "
								>
									<div className="pointer-events-none absolute inset-x-0 top-0 h-32 overflow-hidden">
										<div className="absolute -left-16 -top-20 h-36 w-[130%] rotate-[-7deg] rounded-[50%] bg-gradient-to-r from-violet-500/20 via-purple-500/10 to-transparent blur-xl" />
										<div className="absolute left-1/2 top-4 h-20 w-40 -translate-x-1/2 rounded-full bg-violet-500/15 blur-3xl" />
									</div>

									<button
										type="button"
										onClick={closeAddWord}
									aria-label={t("form.close")}
										className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-slate-700/80 bg-slate-900/70 text-slate-500 transition hover:border-violet-400/50 hover:bg-violet-500/10 hover:text-white active:scale-95"
									>
										<X className="h-4 w-4" />
									</button>

									<div className="relative px-6 pb-6 pt-5 sm:px-8">
										<div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-violet-400/30 bg-violet-500/15 text-violet-300 ">
											<BookPlus className="h-6 w-6" />
										</div>
										<div className="mt-4 text-center">
											<h2 id="topic-add-word-title" className="text-xl font-bold text-white sm:text-2xl">
											{t("form.addTitle")}
											</h2>
											<p className="mt-1 text-sm text-slate-400">
											{t("form.addSubtitle")}
											</p>
										</div>

										{/* nhập từ */}
										<div className="relative mt-6 flex flex-col gap-2">
											<label className="text-sm font-medium text-slate-300">
											{t("form.word")}
											</label>
											<div className="relative">
												<Tag className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-400" />
												<input
													type="text"
													name="word"
													value={english}
													onChange={handleEnglishChange}
												placeholder={t("form.wordPlaceholder")}
													required
													autoComplete="off"
													className="w-full rounded-xl border border-slate-700/80 bg-[#080d1c] py-3 pl-10 pr-4 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
												/>
											</div>

											{suggestions.length > 0 && (
												<div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-xl border border-violet-500/30 bg-[#11162a] shadow-xl shadow-violet-950/40">
													{suggestions.map((word) => (
														<button
															key={word}
															type="button"
															onClick={() => handleSelectWord(word)}
															className="block w-full px-4 py-2.5 text-left text-sm text-slate-300 transition hover:bg-violet-500/10 hover:text-white"
														>
															{word}
														</button>
													))}
												</div>
											)}
										</div>

										{isLookingUp && <p role="status" className="mt-3 text-sm text-slate-400">{t("form.lookupLoading")}</p>}
										{lookupError && <p role="alert" className="mt-3 text-sm text-red-400">{t("form.lookupError")}</p>}
										{submitError && <p role="alert" className="mt-3 text-sm text-red-400">{submitError}</p>}
										{/* nhập nghĩa */}
										<div className="mt-4 flex flex-col gap-2">
											<label className="text-sm font-medium text-slate-300">
											{t("form.translation")}
											</label>
											<div className="relative">
												<Languages className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-400" />
												<input
													type="text"
													name="translation"
													value={vietnamese}
													onChange={(e) => setVietnamese(e.target.value)}
												placeholder={t("form.translationPlaceholder")}
													required
													className="w-full rounded-xl border border-slate-700/80 bg-[#080d1c] py-3 pl-10 pr-4 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
												/>
											</div>
										</div>

										{/* nhập câu ví dụ */}
										<div className="mt-4 flex flex-col gap-2">
											<label className="text-sm font-medium text-slate-300">
											{t("form.example")}
											</label>
											<div className="relative">
												<NotebookText className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-violet-400" />
												<textarea
													name="example"
													value={example}
													onChange={(e) => setExample(e.target.value)}
													rows={3}
												placeholder={t("form.examplePlaceholder")}
													className="w-full resize-none rounded-xl border border-slate-700/80 bg-[#080d1c] py-3 pl-10 pr-4 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
												/>
											</div>
										</div>
									</div>

									<div className="flex gap-3 border-t border-violet-500/15 bg-[#090e1d]/80 px-6 py-4 sm:px-8">
										<button
											type="button"
											onClick={closeAddWord}
											className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-3 text-sm font-semibold text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white active:scale-[0.98]"
										>
											<X className="h-4 w-4 text-violet-400" />
										{t("form.cancel")}
										</button>

										<button
											type="submit"
											disabled={isLookingUp || isSubmitting}
											aria-busy={isSubmitting}
											className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-500 px-3 py-3 text-sm font-semibold text-white shadow-[0_10px_28px_-12px_rgba(139,92,246,0.9)] transition hover:from-blue-500 hover:to-violet-400 active:scale-[0.98] disabled:cursor-wait disabled:opacity-60"
										>
											<Sparkles className="h-4 w-4" />
											{t(isSubmitting ? "form.adding" : "form.add")}
										</button>
									</div>
								</form>
							</MobileDialogOverlay>
						)}
					</div>
				</div>

				{/* Main Table Container */}
				<div
					className={
						viewMode === "list"
							? "overflow-hidden rounded-2xl border border-slate-800/80 bg-[#0b1220]/70 p-3 shadow-[0_20px_60px_rgba(0,0,0,0.18)] sm:p-4"
							: ""
					}
				>
					{/* table Header */}
					{viewMode === "list" && (
						<div className="hidden grid-cols-12 items-center border-b border-slate-800/70 px-5 pb-4 pt-2 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-slate-500 md:grid">
							<div className="col-span-2">{t("word")}</div>
							<div className="col-span-2">IPA</div>
							<div className="col-span-2">{t("meaning")}</div>
							<div className="col-span-3">{t("example")}</div>
							<div className="col-span-2">{t("status")}</div>
							<div className="col-span-1 text-right">{t("actions")}</div>
						</div>
					)}

					{/* Word */}
					{masteredError && <p role="alert" className="mb-3 text-sm text-red-600">{notebookT("masteredError")}</p>}
					{words.length === 0 ? (
						<div className="py-16 text-center">
							<div className="mb-4 text-4xl">📚</div>

							<h3 className="text-xl font-semibold text-white">
								{t("emptyTitle")}
							</h3>

							<p className="mt-2 text-md text-slate-400">
								{t("emptyBody")}
							</p>
						</div>
					) : filteredWords.length === 0 ? (
						<div className="py-16 text-center">
							<div className="mb-4 text-4xl">🔎</div>

							<h3 className="text-xl font-semibold text-white">
								{t("noResultsTitle")}
							</h3>

							<p className="mt-2 text-md text-slate-400">
								{t("noResultsBody")}
							</p>
						</div>
					) : (
						<div
							className={
								viewMode === "list"
									? "mt-3 space-y-3 md:space-y-2"
									: "grid grid-cols-1 gap-4 md:grid-cols-2"
							}
						>
							{currentWords.map((word) => (
								<Word
									key={word._id}
									word={word}
									onDelete={() => setDeleting(word)}
									onFix={handleFix}
									variant={viewMode}
									parts={getPartsOfSpeech?.(word.english) || []}
									menuOpen={openWordMenu === word._id}
									onMenuToggle={() => setOpenWordMenu(current => current === word._id ? null : word._id)}
									onMenuClose={() => setOpenWordMenu(null)}
									isMastered={masteredPending[word._id] ?? (word.status === true)}
									masteredPending={masteredPending[word._id] !== undefined}
									onToggleMastered={() => void toggleMastered(word)}
								/>
							))}
						</div>
					)}
					{/* Pagination */}
					<div className="mt-5 flex items-center justify-between border-t border-slate-800/60 px-1 pt-4 text-xs text-slate-400 md:px-2">
						<span>
							{t("pagination", { count: filteredWords.length, current: currentPage, total: totalPages })}
						</span>

						<div className="flex gap-2">
							<button
								onClick={() => setCurrentPage((page) => page - 1)}
								disabled={currentPage === 1}
								className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-slate-300 transition-all hover:bg-slate-800 hover:text-white hover:border-slate-600 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-slate-900 disabled:hover:text-slate-300"
							>
								{t("previous")}
							</button>

							<button
								onClick={() => setCurrentPage((page) => page + 1)}
								disabled={currentPage === totalPages}
								className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-emerald-300 transition hover:border-emerald-400 hover:bg-emerald-500 hover:text-emerald-950 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-emerald-500/25 disabled:hover:bg-emerald-500/10 disabled:hover:text-emerald-300"
							>
								{t("next")}
							</button>
						</div>
					</div>
				</div>
			</div>
			{deleting && <DeleteDialog word={deleting} onClose={() => setDeleting(null)} onDelete={handleDelete} t={notebookT} />}
		</div>
	);
}
