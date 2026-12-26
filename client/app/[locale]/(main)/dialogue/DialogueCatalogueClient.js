"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import {
	ArrowRight,
	BookOpen,
	Clapperboard,
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	GraduationCap,
	Grid2X2,
	LoaderCircle,
	Plane,
	Search,
	X,
	Sun,
} from "lucide-react";
import { lessonData, legacyCourseIds } from "./_data/lessonData";
import { getLocalizedDialogueValue } from "@/app/_lib/dialogue/localization";
import { matchesCourseCategory } from "@/app/_lib/dialogue/catalogueCategories.mjs";
import { useLocale, useTranslations } from "next-intl";
import { useAuth } from "@/app/_contexts/AuthContext";
import { useCatalogueProgressResource } from "@/app/_lib/useStudyResources";
import { useRouter } from "@/i18n/navigation";
import heroStyles from "./dialogue-hero.module.css";
import { withRemoteMedia } from "@/app/_lib/media.mjs";
// Moved course folders load their cover from the media host (see app/_lib/media.mjs).
const courseImages = withRemoteMedia({
	"everyday-plans": "/dialogue/everyday-plans/thumbnails/making-plans-after-work.webp",
	"at-the-airport-v6": "/dialogue/at-the-airport-v6/thumbnails/checking-in.webp",
	"at-the-airport-a2-v4": "/dialogue/at-the-airport-v6/thumbnails/checking-in.webp",
	"arriving-in-chicago-v6": "/dialogue/arriving-in-chicago-v6/thumbnails/following-the-signs.webp",
	"arriving-in-chicago-a2-v4": "/dialogue/arriving-in-chicago-v6/thumbnails/following-the-signs.webp",
	"coffee-shop": "/dialogue/coffee-shop/thumbnails/coffee-shop.webp",
	"greetings-and-introductions-v6": "/dialogue/greetings-and-introductions/thumbnails/greetings-and-introductions.webp",
	"restaurant-v6": "/dialogue/restaurant/thumbnails/restaurant.webp",
	"asking-for-directions-v6": "/dialogue/asking-for-directions/thumbnails/asking-for-direction.webp",
	"grateful-v6": "/stories/grateful/thumbnails/grateful.webp",
	"ten-minutes-a-day-v6": "/stories/ten-minutes-a-day/thumbnails/ten-minutes-a-day.webp",
	"a-little-lie-v6": "/stories/a-little-lie/thumbnails/the-broken-window.webp",
	"a-small-surprise-v6": "/stories/a-small-surprise/thumbnails/a-small-surprise.webp",
	"conan-season-1-a2-v4": "/stories/conan-season-1/thumbnails/conan-season-1.png",
	"naruto-season-1-a2-v4": "/stories/naruto-season-1/thumbnails/naruto-season-1.webp",
	"conan-season-1-a2-v4": "/stories/conan-season-1/thumbnails/conan-season-1.png",
	"naruto-season-1-a2-v4": "/stories/naruto-season-1/thumbnails/naruto-season-1.webp",
	"conan-season-1-a2-v4": "/stories/conan-season-1/thumbnails/conan-season-1.png",
	"naruto-season-1-a2-v4": "/stories/naruto-season-1/thumbnails/naruto-season-1.webp",
	"conan-season-1-v6": "/stories/conan-season-1/thumbnails/conan-season-1.png",
	"naruto-season-1-v6": "/stories/naruto-season-1/thumbnails/naruto-season-1.webp",
	"walk-in-the-park-v6": "/dialogue/walk-in-the-park/thumbnails/walk-in-the-park.webp",
	"coffee-shop-v6": "/dialogue/coffee-shop/thumbnails/coffee-shop.webp",
	"grocery-store-v6": "/dialogue/grocery-store/thumbnails/grocery-store.webp",
	"greetings-and-introductions": "/dialogue/greetings-and-introductions/thumbnails/greetings-and-introductions.webp",

	"asking-for-directions":
		"/dialogue/asking-for-directions/thumbnails/asking-for-direction.webp",
	"at-a-hotel": "/dialogue/at-a-hotel/thumbnails/at-a-hotel.webp",
	"grocery-store": "/dialogue/grocery-store/thumbnails/grocery-store.webp",
	"restaurant": "/dialogue/restaurant/thumbnails/restaurant.webp",
	"walk-in-the-park": "/dialogue/walk-in-the-park/thumbnails/walk-in-the-park.webp",
	"ten-minutes-a-day": "/stories/ten-minutes-a-day/thumbnails/ten-minutes-a-day.webp",
	"grateful": "/stories/grateful/thumbnails/grateful.webp",
	"a-small-surprise": "/stories/a-small-surprise/thumbnails/a-small-surprise.webp",
	"a-little-lie": "/stories/a-little-lie/thumbnails/the-broken-window.webp",
	"naruto-season-1": "/stories/naruto-season-1/thumbnails/naruto-season-1.webp",
	"conan-season-1": "/stories/conan-season-1/thumbnails/conan-season-1.png",
});
const combinedCourses = {
	"greetings-and-introductions": "greetings-and-introductions-a2",
	"coffee-shop": "coffee-shop-a2",
	// Pairs built on the A1 v6 / A2 v4 rules.
	"coffee-shop-v6": "coffee-shop-a2-v4",
	"walk-in-the-park-v6": "walk-in-the-park-a2-v4",
	"a-small-surprise-v6": "a-small-surprise-a2-v4",
	"a-little-lie-v6": "a-little-lie-a2-v4",
	"ten-minutes-a-day-v6": "ten-minutes-a-day-a2-v4",
	"grateful-v6": "grateful-a2-v4",
	"asking-for-directions-v6": "asking-for-directions-a2-v4",
	"restaurant-v6": "restaurant-a2-v4",
	"greetings-and-introductions-v6": "greetings-and-introductions-a2-v4",
	"grocery-store-v6": "grocery-store-a2-v4",
	"conan-season-1-v6": "conan-season-1-a2-v4",
	"naruto-season-1-v6": "naruto-season-1-a2-v4",
	"at-the-airport-v6": "at-the-airport-a2-v4",
	"arriving-in-chicago-v6": "arriving-in-chicago-a2-v4",
};

function getCourseImage(courseId) {
	return courseImages[courseId] || "/hero-img.png";
}

const cefrLevelLabels = {
	beginner: "A1",
	a1: "A1",
	a2: "A2",
	b1: "B1",
	b2: "B2",
	c1: "C1",
	c2: "C2",
};

const courseLevelsByFilter = {
	beginner: ["beginner", "a1", "a2"],
	intermediate: ["intermediate", "b1", "b2"],
	advanced: ["advanced", "c1", "c2"],
};

function getCourseLevelFilter(level) {
	const normalizedLevel = level?.toLowerCase();
	return Object.entries(courseLevelsByFilter).find(([, levels]) =>
		levels.includes(normalizedLevel),
	)?.[0];
}

// "Daily life" gathers every everyday dialogue except travel; travel, stories and anime keep their own topics.
const dialogueCategories = ["all", "daily", "travel", "anime", "story"];

const topicCategories = ["daily", "travel", "anime", "story"];
// A topic with fewer courses than this folds into "other" instead of getting its own chip. Zero keeps every topic visible.
const MIN_CATEGORY_COURSES = 0;

function matchesCategory(course, category) {
	if (category === "daily") return course.contentType !== "story" && !matchesCourseCategory(course, "travel");
	return matchesCourseCategory(course, category);
}

const categoryIcons = {
	all: Grid2X2,
	daily: Sun,
	travel: Plane,
	anime: Clapperboard,
	story: BookOpen,
};

const levelRank = { beginner: 1, a1: 1, a2: 2, intermediate: 3, b1: 3, b2: 4, advanced: 5, c1: 5, c2: 6 };

// Easiest level a course covers, so beginners see A1 material first.
function getCourseRank(course) {
	const levels = course.catalogueSearchLevels || [course.level?.toLowerCase()];
	return Math.min(...levels.map(level => levelRank[level] ?? 99));
}

function sortByLevel(items) {
	return [...items].sort((a, b) => getCourseRank(a) - getCourseRank(b));
}

function getCefrLevelLabel(level) {
	const normalizedLevel = level?.toLowerCase();
	return cefrLevelLabels[normalizedLevel] ?? level;
}

export default function DialogueCatalogueClient({ isStartIntent = false, initialCategory = "all" }) {
	const router = useRouter();
	const t = useTranslations("DialogueLanding");
	const locale = useLocale();
	const levelOptions = ["all", "beginner", "intermediate", "advanced"].map(
		(value) => ({ value, label: t(`levels.${value}`) }),
	);
	const levelLabels = Object.fromEntries(
		levelOptions.map((option) => [option.value, option.label]),
	);
	const getLocalizedCourseValue = (course, field) => getLocalizedDialogueValue(course, field, locale);
	const allCourses = useMemo(() => Object.values(lessonData).filter((course) => !legacyCourseIds.includes(course.id)), []);
	const courses = useMemo(() => {
		const courseIds = new Set(allCourses.map((course) => course.id));
		const availablePairs = Object.entries(combinedCourses).filter(([a1, a2]) => courseIds.has(a1) && courseIds.has(a2));
		const secondaryIds = new Set(availablePairs.map(([, a2]) => a2));
		const pairByPrimary = new Map(availablePairs);
		return allCourses
			.filter((course) => !secondaryIds.has(course.id))
			.map((course) => pairByPrimary.has(course.id) ? { ...course, catalogueLevelLabel: "A1–A2", catalogueSearchLevels: ["a1", "a2"], secondaryCourseId: pairByPrimary.get(course.id) } : course);
	}, [allCourses]);
	const sparseCategories = useMemo(() => new Set(topicCategories.filter(category =>
		courses.filter(course => matchesCourseCategory(course, category)).length < MIN_CATEGORY_COURSES)), [courses]);
	const shownCategories = dialogueCategories.filter(category => !sparseCategories.has(category));
	const categoryCounts = useMemo(() => Object.fromEntries(dialogueCategories.map(category => [category,
		category === "all" ? courses.length : courses.filter(course => matchesCategory(course, category)).length])), [courses]);
	const { user, loading: authLoading } = useAuth();
	const userId = user?._id || user?.id;
	const {
		data: progressSnapshot,
		loading: progressLoading,
		error: progressError,
		refresh: refreshProgress,
	} = useCatalogueProgressResource(userId, allCourses, !authLoading);
	const progressByLesson = useMemo(() => progressSnapshot || {}, [progressSnapshot]);
	const isProgressLoading = authLoading || Boolean(userId && progressLoading);
	const hasConfirmedProgress = !isProgressLoading && (!userId || progressSnapshot !== undefined);
	const progressUnavailable = Boolean(userId && progressError && progressSnapshot === undefined);
	const progressRefreshFailed = Boolean(userId && progressError && progressSnapshot !== undefined);
	// Until sign-in and progress are known, neither banner is right, so a placeholder holds the space.
	const isBannerPending = !hasConfirmedProgress && !progressUnavailable;
	const [search, setSearch] = useState("");
	const [selectedLevel, setSelectedLevel] = useState("all");
	const [levelMenuOpen, setLevelMenuOpen] = useState(false);
	const [selectedCategory, setSelectedCategory] = useState(dialogueCategories.includes(initialCategory) ? initialCategory : ["food", "other"].includes(initialCategory) ? "daily" : "all");
	const startIntentHandled = useRef(false);
	const categoryNavRef = useRef(null);
	const searchRef = useRef(null);
	// Large screens show search as an icon in the filter row; clicking it opens the input in place.
	const [searchOpen, setSearchOpen] = useState(false);
	const searchToggleRef = useRef(null);
	const [categoryScroll, setCategoryScroll] = useState({
		left: false,
		right: false,
	});
	const selectedLevelLabel = levelOptions.find(option => option.value === selectedLevel)?.label;
	const shortLevelLabel = { beginner: "A1–A2", intermediate: "B1–B2", advanced: "C1–C2" }[selectedLevel] || t("levelShort");
	const [isPhone, setIsPhone] = useState(false);
	const [isWide, setIsWide] = useState(false);
	useEffect(() => {
		const phoneQuery = window.matchMedia("(max-width: 639px)");
		const wideQuery = window.matchMedia("(min-width: 1024px)");
		const update = () => {
			setIsPhone(phoneQuery.matches);
			setIsWide(wideQuery.matches);
		};
		update();
		phoneQuery.addEventListener("change", update);
		wideQuery.addEventListener("change", update);
		return () => {
			phoneQuery.removeEventListener("change", update);
			wideQuery.removeEventListener("change", update);
		};
	}, []);

	useEffect(() => {
		function focusSearch(event) {
			if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.isComposing || event.repeat) return;
			if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable]:not([contenteditable='false']), [role='dialog']")) return;
			if (document.querySelector("dialog[open], [role='dialog'][aria-modal='true']")) return;
			if (!searchRef.current && !searchToggleRef.current) return;
			event.preventDefault();
			if (searchRef.current) searchRef.current.focus();
			else searchToggleRef.current.click();
		}
		window.addEventListener("keydown", focusSearch);
		return () => window.removeEventListener("keydown", focusSearch);
	}, []);

	// The filter row sticks right under the site header, whose height varies.
	const [headerHeight, setHeaderHeight] = useState(64);
	useEffect(() => {
		const header = document.querySelector("header");
		if (!header) return;
		const update = () => setHeaderHeight(header.offsetHeight);
		const observer = new ResizeObserver(update);
		observer.observe(header);
		update();
		return () => observer.disconnect();
	}, []);

	// Large screens: the sticky filter row slides away while scrolling down and returns when scrolling up.
	const [filterHidden, setFilterHidden] = useState(false);
	useEffect(() => {
		let lastY = window.scrollY;
		const onScroll = () => {
			const y = window.scrollY;
			const delta = y - lastY;
			if (Math.abs(delta) < 8) return;
			lastY = y;
			setFilterHidden(y >= 200 && delta > 0);
		};
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => window.removeEventListener("scroll", onScroll);
	}, []);

	useEffect(() => {
		if (!levelMenuOpen) return;
		const closeOnOutsideClick = event => {
			if (!event.target.closest("[data-level-filter]")) setLevelMenuOpen(false);
		};
		document.addEventListener("pointerdown", closeOnOutsideClick);
		return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
	}, [levelMenuOpen]);

	useEffect(() => {
		const nav = categoryNavRef.current;
		if (!nav) return;

		const updateScrollButtons = () => {
			const fitsWithoutButtons =
				nav.scrollWidth <= nav.parentElement.clientWidth + 1;
			const left = !fitsWithoutButtons && nav.scrollLeft > 1;
			const right =
				!fitsWithoutButtons &&
				nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 1;
			setCategoryScroll((previous) =>
				previous.left === left && previous.right === right
					? previous
					: { left, right },
			);
		};

		const keepSelectedVisible = () => {
			const selected = nav.querySelector('[aria-pressed="true"]');
			if (!selected) return;
			const navRect = nav.getBoundingClientRect();
			const selectedRect = selected.getBoundingClientRect();
			if (selectedRect.left < navRect.left + 8) {
				nav.scrollBy({ left: selectedRect.left - navRect.left - 8 });
			} else if (selectedRect.right > navRect.right - 8) {
				nav.scrollBy({ left: selectedRect.right - navRect.right + 8 });
			}
		};

		const resizeObserver = new ResizeObserver(updateScrollButtons);
		resizeObserver.observe(nav);
		nav.addEventListener("scroll", updateScrollButtons, { passive: true });
		window.addEventListener("resize", keepSelectedVisible);
		keepSelectedVisible();
		updateScrollButtons();

		return () => {
			resizeObserver.disconnect();
			nav.removeEventListener("scroll", updateScrollButtons);
			window.removeEventListener("resize", keepSelectedVisible);
		};
	}, [selectedCategory]);

	const courseStats = useMemo(() => {
		return Object.fromEntries(
			allCourses.map((course) => {
				const savedProgress = progressByLesson[course.id] || [];
				const progressByDialogue = new Map(
					savedProgress.map((item) => [
						item.dialogueId,
						new Set((item.completedTaskIds || []).map(String)),
					]),
				);
				const totalTaskCount = course.dialogues.reduce(
					(total, dialogue) => total + dialogue.tasks.length,
					0,
				);
				const completedTaskCount = course.dialogues.reduce(
					(total, dialogue) => {
						const completedIds = progressByDialogue.get(dialogue.id);
						return (
							total +
							dialogue.tasks.filter((task) =>
								completedIds?.has(String(task.id)),
							).length
						);
					},
					0,
				);
				const progressPercent = totalTaskCount
					? Math.round((completedTaskCount / totalTaskCount) * 100)
					: 0;
				const latestUpdatedAt = savedProgress.reduce(
					(latest, item) =>
						Math.max(latest, Date.parse(item.updatedAt || 0) || 0),
					0,
				);

				return [
					course.id,
					{
						totalTaskCount,
						completedTaskCount,
						progressPercent,
						isStarted: completedTaskCount > 0,
						isCompleted:
							totalTaskCount > 0 && completedTaskCount === totalTaskCount,
						latestUpdatedAt,
					},
				];
			}),
		);
	}, [allCourses, progressByLesson]);

	// Most recently studied unfinished course, linked straight to its first open task.
	const continueTarget = useMemo(() => {
		if (!userId || !hasConfirmedProgress) return null;
		const course = allCourses
			.filter(item => courseStats[item.id]?.isStarted && !courseStats[item.id].isCompleted)
			.sort((a, b) => courseStats[b.id].latestUpdatedAt - courseStats[a.id].latestUpdatedAt)[0];
		if (!course) return null;
		const completedByDialogue = new Map((progressByLesson[course.id] || []).map(entry => [entry.dialogueId, new Set((entry.completedTaskIds || []).map(String))]));
		let href = `/dialogue/${course.id}`;
		let nextDialogue = null;
		let dialogueStats = null;
		for (const dialogue of course.dialogues) {
			const completedIds = completedByDialogue.get(dialogue.id);
			const nextTask = dialogue.tasks.find(task => !completedIds?.has(String(task.id)));
			if (nextTask) {
				href = `/dialogue/${course.id}/${dialogue.id}/${nextTask.id}`;
				nextDialogue = dialogue;
				// The banner shows how far the learner is in this dialogue, the one "Continue" opens.
				dialogueStats = {
					completedTaskCount: dialogue.tasks.filter(task => completedIds?.has(String(task.id))).length,
					totalTaskCount: dialogue.tasks.length,
				};
				break;
			}
		}
		const stats = courseStats[course.id];
		const progress = dialogueStats || stats;
		const progressPercent = progress.totalTaskCount ? Math.round((progress.completedTaskCount / progress.totalTaskCount) * 100) : 0;
		const imageId = Object.entries(combinedCourses).find(([, secondaryId]) => secondaryId === course.id)?.[0] || course.id;
		return { course, stats, progress: { ...progress, progressPercent }, href, imageId, nextDialogue };
	}, [allCourses, courseStats, hasConfirmedProgress, progressByLesson, userId]);

	const normalizedSearch = search.trim().toLocaleLowerCase(locale);
	const courseMatchesSearch = (course) => {
		if (!normalizedSearch) return true;
		const normalizedLevel = course.level?.toLowerCase();
		const levelFilter = getCourseLevelFilter(normalizedLevel);

		return [
			getLocalizedCourseValue(course, "title"),
			getLocalizedCourseValue(course, "description"),
			normalizedLevel,
			getCefrLevelLabel(normalizedLevel),
			...(course.catalogueSearchLevels || []),
			course.catalogueLevelLabel,
			levelFilter,
			levelLabels[levelFilter],
		].some((value) =>
			value?.toLocaleLowerCase(locale).includes(normalizedSearch),
		);
	};
	const courseMatchesLevel = (course) => {
		if (selectedLevel === "all") return true;

		return (course.catalogueSearchLevels || [course.level?.toLowerCase()]).some((level) =>
			courseLevelsByFilter[selectedLevel].includes(level),
		);
	};
	const courseMatchesCategory = (course) =>
		matchesCategory(course, selectedCategory);
	const courseMatchesFilters = (course) =>
		courseMatchesSearch(course) && courseMatchesLevel(course);
	const visibleCourses = courses.filter(
		(course) => courseMatchesFilters(course) && courseMatchesCategory(course),
	);
	const groupedView = selectedCategory === "all" && !normalizedSearch;
	const sections = groupedView
		? shownCategories
			.filter(category => category !== "all")
			.map(category => {
				const all = visibleCourses.filter(course => matchesCategory(course, category));
				// The starter course already sits on top, so its section skips it but still counts it.
				return { category, total: all.length, items: sortByLevel(all) };
			})
			.filter(section => section.items.length)
			// Sections open with their easiest course; ties keep the bigger section first.
			.sort((a, b) => getCourseRank(a.items[0]) - getCourseRank(b.items[0]) || b.items.length - a.items.length)
		: [{ category: null, items: sortByLevel(visibleCourses) }];

	useEffect(() => {
		if (startIntentHandled.current || !isStartIntent) return;
		if (isProgressLoading) return;

		startIntentHandled.current = true;
		if (userId && progressSnapshot === undefined && progressError) {
			router.replace("/dialogue");
			return;
		}

		const hasLearningProgress = Object.values(courseStats).some(
			(stats) => stats.completedTaskCount > 0,
		);
		router.replace(
			hasLearningProgress
				? "/dialogue"
				: "/dialogue/greetings-and-introductions-v6",
		);
	}, [courseStats, isProgressLoading, isStartIntent, progressError, progressSnapshot, router, userId]);

	if (isStartIntent) {
		return (
			<main className="flex min-h-screen items-center justify-center bg-page px-4 text-main">
				<div role="status" aria-live="polite" className="flex items-center gap-2 text-sm text-secondary">
					<LoaderCircle size={17} aria-hidden="true" className="shrink-0 animate-spin text-brand-text" />
					{t("progressLoading")}
				</div>
			</main>
		);
	}

	// Rendered in two places; CSS shows only the one that fits the screen.
	const renderLevelFilter = (compact = false) => (
		<div data-level-filter className="relative shrink-0">
			<button
				type="button"
				aria-label={t("levelFilter")}
				aria-haspopup="listbox"
				aria-expanded={levelMenuOpen}
				onClick={() => setLevelMenuOpen(open => !open)}
				className={`flex cursor-pointer items-center rounded-xl border bg-surface text-sm font-medium text-main outline-none transition hover:border-primary/40 focus:border-primary focus:ring-2 focus:ring-primary/20 ${compact ? "h-12 gap-1.5 px-3" : "h-11 min-w-56 gap-3 pl-3 pr-3"} ${compact && selectedLevel !== "all" ? "border-primary" : "border-app"}`}
			>
				{!compact && <GraduationCap className="h-4 w-4 shrink-0 text-brand-text" />}
				<span className="flex-1 whitespace-nowrap text-left">{compact ? shortLevelLabel : selectedLevelLabel}</span>
				<ChevronDown className={`h-4 w-4 shrink-0 text-secondary transition-transform ${levelMenuOpen ? "rotate-180" : ""}`} />
			</button>
			{levelMenuOpen && (
				<div role="listbox" aria-label={t("levelFilter")} className={`sj-dropdown absolute right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-app bg-surface p-1 shadow-xl ${compact ? "w-max min-w-44" : "w-full"}`}>
					{levelOptions.map(option => (
						<button
							key={option.value}
							type="button"
							role="option"
							aria-selected={selectedLevel === option.value}
							onClick={() => {
								setSelectedLevel(option.value);
								setLevelMenuOpen(false);
							}}
							className={`block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm transition ${selectedLevel === option.value ? "bg-primary/15 text-primary" : "text-main hover:bg-hover"}`}
						>
							{option.label}
						</button>
					))}
				</div>
			)}
		</div>
	);

	const continueButton = continueTarget && (
		<Link
			href={`/dialogue/${continueTarget.course.id}`}
			className="group inline-flex h-12 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-5 font-bold text-white transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text max-sm:w-full"
		>
			{t("continue")}
			<ArrowRight size={18} aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" />
		</Link>
	);

	const renderCourseCard = (course) => {
		const primaryStats = courseStats[course.id];
		const secondary = course.secondaryCourseId ? lessonData[course.secondaryCourseId] : null;
		const secondaryStats = secondary && courseStats[secondary.id];
		const stats = secondaryStats ? { ...primaryStats, isCompleted: primaryStats.isCompleted || secondaryStats.isCompleted, isStarted: primaryStats.isStarted || secondaryStats.isStarted } : primaryStats;
		const targetId = secondaryStats?.isStarted && (!primaryStats.isStarted || secondaryStats.latestUpdatedAt > primaryStats.latestUpdatedAt) ? secondary.id : course.id;
		const statusLabel = !hasConfirmedProgress
			? null
			: stats.isCompleted
				? t("completed")
				: stats.isStarted
					? t("learning")
					: null;
		// The status replaces "Explore" in the card footer; the colour tells completed (blue) from learning (violet).
		const statusClassName = stats.isCompleted ? "text-sky-700 dark:text-sky-300" : "text-violet-600 dark:text-violet-300";

		return (
			<Link
				key={course.id}
				href={`/dialogue/${targetId}`}
				className={`group h-full cursor-pointer flex-col overflow-hidden rounded-[18px] border border-b-4 border-slate-800 bg-slate-900 transition-all duration-300 ease-out hover:border-emerald-500/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transform-none motion-reduce:transition-none flex max-sm:flex-row`}
			>
				{/* Thumbnail */}
				<div className="relative aspect-[2.1/1] overflow-hidden bg-slate-900 max-sm:aspect-auto max-sm:w-[34%] max-sm:shrink-0">
					<Image
						src={getCourseImage(course.id)}
						alt={getLocalizedCourseValue(course, "title")}
						fill
						className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none"
						sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
					/>
					<div className="absolute inset-0 bg-gradient-to-t from-[#0b1424]/30 via-transparent to-transparent" />
				</div>

				{/* Content */}
				<div className="flex min-w-0 flex-1 flex-col px-4 pb-3 pt-3 sm:pt-4 max-sm:px-3 max-sm:pb-2 max-sm:pt-2.5">
					{/* Long titles wrap to a second line instead of being cut off. */}
					<div className="mb-3 flex min-w-0 items-start gap-2 max-sm:mb-1.5">
						<h3 className="min-w-0 flex-1 line-clamp-2 break-words text-lg font-bold leading-snug text-slate-50 max-sm:text-base transition-colors duration-200 group-hover:text-teal-600 dark:group-hover:text-teal-400 motion-reduce:transition-none">
							{getLocalizedCourseValue(course, "title")}
						</h3>
						<span className="mt-0.5 shrink-0 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[0.6875rem] font-semibold text-emerald-400">
							{course.catalogueLevelLabel || getCefrLevelLabel(course.level)}
						</span>
					</div>
					<p className="mb-3 line-clamp-1 text-sm leading-5 text-slate-400 max-sm:mb-2">
						{getLocalizedCourseValue(course, "description")}
					</p>

					<div className="mt-auto flex items-center justify-between gap-2 border-t border-app pt-2.5 text-xs text-secondary">
						<span>{t("dialogues", { count: course.dialogues.length })}</span>
						<span className={`inline-flex shrink-0 items-center gap-1 font-semibold ${statusLabel ? statusClassName : "text-emerald-400"}`}>
							{statusLabel ? <>{stats.isCompleted && <span aria-hidden="true">✓</span>}{statusLabel}</> : t("exploreAction")}
							<ArrowRight size={14} className="transition duration-200 group-hover:translate-x-1 motion-reduce:transform-none motion-reduce:transition-none" aria-hidden="true" />
						</span>
					</div>
				</div>
			</Link>
		);
	};

	const showSearchRow = Boolean(continueTarget && isWide && (searchOpen || search));
	const closeSearch = () => {
		setSearch("");
		setSearchOpen(false);
		requestAnimationFrame(() => searchToggleRef.current?.focus());
	};

	const renderSearch = ({ autoFocus = false, compact = false } = {}) => (
		<div className="flex gap-2">
			<label className="relative block min-w-0 flex-1">
				<span className="sr-only">{t("searchLabel")}</span>
				<Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-secondary" />
				<input
					ref={searchRef}
					type="search"
					autoFocus={autoFocus}
					value={search}
					onChange={(event) => setSearch(event.target.value)}
					placeholder={t(isPhone ? "searchPlaceholderShort" : "searchPlaceholder")}
					className={`w-full text-sm text-main outline-none transition placeholder:text-secondary pl-11 ${compact ? "h-10 rounded-full border border-transparent bg-surface-muted pr-11 focus:border-primary/50 focus-visible:!outline-none [&::-webkit-search-cancel-button]:hidden" : "h-12 rounded-xl border border-app bg-surface pr-4 max-sm:pr-2 shadow-sm focus:border-primary focus:ring-2 focus:ring-primary/15"}`}
				/>
			</label>
			<div className="sm:hidden">{renderLevelFilter(true)}</div>
		</div>
	);

	return (
		<main data-testid="dialogue-catalogue" className="min-h-screen bg-page px-4 pb-10 text-main sm:px-6 lg:px-8">
			<div className="mx-auto max-w-[1548px]">
				{/* ==================== HERO SECTION ==================== */}
				{isBannerPending ? (
					<section data-testid="dialogue-banner-pending" className="overflow-hidden rounded-3xl border border-b-4 border-app bg-hero max-sm:hidden sm:mt-5 sm:flex sm:min-h-[190px] md:min-h-[220px]">
						<h1 className="sr-only">{t.rich("title", { accent: (text) => text })}</h1>
						<div aria-hidden="true" className="w-1/2 animate-pulse bg-surface-muted motion-reduce:animate-none lg:w-2/5 xl:w-1/3" />
						<div aria-hidden="true" className="flex flex-1 animate-pulse flex-col justify-center gap-4 px-8 motion-reduce:animate-none xl:px-10">
							<div className="h-3 w-24 rounded-full bg-surface-muted" />
							<div className="h-8 w-1/2 rounded-lg bg-surface-muted" />
							<div className="h-3 w-3/4 rounded-full bg-surface-muted" />
							<div className="h-2 w-full rounded-full bg-surface-muted" />
						</div>
					</section>
				) : (
					<section className={`relative overflow-hidden bg-hero max-sm:overflow-visible max-sm:bg-transparent md:flex md:min-h-[220px] md:items-center ${continueTarget ? "max-sm:hidden sm:mt-5 sm:rounded-3xl sm:border sm:border-b-4 sm:border-primary/40" : ""}`}>
						{continueTarget ? (
							// The banner shows the course being studied. Its art fills the left side (one third on large screens) and fades into the banner right where
							// the text begins, so text and picture read as one block.
							<div className="absolute inset-y-0 left-0 w-1/2 max-sm:hidden lg:w-2/5 xl:w-1/3" style={{ maskImage: "linear-gradient(270deg, transparent, black 9%)", WebkitMaskImage: "linear-gradient(270deg, transparent, black 9%)" }} aria-hidden="true">
								<Image src={getCourseImage(continueTarget.imageId)} alt="" fill priority sizes="(min-width: 1280px) 34vw, (min-width: 1024px) 40vw, 50vw" className="object-cover object-[50%_10%]" />
							</div>
						) : (
							<Image src="/images/banners/dialogue-winter-banner-v2.webp" alt="" fill priority sizes="100vw" className="object-cover object-[85%_65%] max-sm:hidden" aria-hidden="true" />
						)}
						<div className={`${continueTarget ? heroStyles.overlayEnd : heroStyles.overlay} max-sm:hidden`} aria-hidden="true" />
						{continueTarget && (
							// A soft glow of the theme colour rising from the bottom-right gives the text side some depth (dark themes only, see the stylesheet).
							<div className={heroStyles.glow} aria-hidden="true" />
						)}
						<div className={`relative w-full px-5 py-6 max-sm:px-0 max-sm:pb-0 max-sm:pt-4 sm:px-8 lg:px-8 ${continueTarget ? "" : "sm:py-7"}`}>
							<div className={`min-w-0 ${continueTarget ? "md:ml-[50%] md:pl-4 lg:ml-[40%] lg:pl-8 xl:ml-[33.333%] xl:pl-10" : "max-w-lg md:max-w-[44%]"}`}>
								<h1 className={continueTarget ? "sr-only" : "text-3xl font-bold tracking-tight text-main max-sm:text-2xl sm:text-4xl"}>
									{t.rich("title", {
										accent: (text) => (
											<span className="text-brand-text">{text}</span>
										),
									})}
								</h1>
								{continueTarget ? (
									// The course being studied is the headline, matching the picture beside it.
									<>
										<p className="text-xs font-semibold uppercase tracking-wide text-brand-text">{t("learning")}</p>
										<div className="mt-1 flex min-w-0 items-center gap-3">
											<h2 className="min-w-0 truncate text-2xl font-bold tracking-tight text-main sm:text-3xl">{getLocalizedCourseValue(continueTarget.course, "title")}</h2>
											<span className="shrink-0 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-brand-text">{getCefrLevelLabel(continueTarget.course.level)}</span>
										</div>
										<p className="mt-3 hidden truncate text-sm text-secondary lg:block">{getLocalizedCourseValue(continueTarget.course, "description")}</p>
										{/* Large screens put the button beside the progress, so the banner stays as tall as the guest one (220px). */}
										<div className="mt-3 lg:mt-5 lg:flex lg:items-end lg:gap-8">
											<div className="min-w-0 flex-1">
												<div className="flex items-baseline justify-between gap-3 text-sm">
													<span className="min-w-0 truncate font-medium text-main">
														{continueTarget.nextDialogue && getLocalizedDialogueValue(continueTarget.nextDialogue, "title", locale)}
													</span>
													<span className="shrink-0 font-semibold tabular-nums text-secondary">
														{t("completedCount", { completed: continueTarget.progress.completedTaskCount, total: continueTarget.progress.totalTaskCount })}
													</span>
												</div>
												<div className={`mt-2.5 h-2 overflow-hidden rounded-full bg-surface-muted ${heroStyles.progressTrack}`}>
													<div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${continueTarget.progress.progressPercent}%` }} />
												</div>
											</div>
											<div className="mt-3 flex min-w-0 justify-end lg:mt-0">
												{continueButton}
											</div>
										</div>
									</>
								) : (
									<>
										<p className="mt-1.5 max-w-2xl text-sm leading-6 text-secondary max-sm:hidden sm:text-base">
											{t("subtitle")}
										</p>
										<div className="mt-4 max-sm:mt-3">{renderSearch()}</div>
									</>
								)}
							</div>
						</div>
					</section>
				)}
				{/* While the banner shows the course being studied, search sits below it (on large screens it joins the filter row; the desktop sidebar has no search). */}
				{continueTarget && !isWide && <div className="mt-4 max-sm:mt-3">{renderSearch()}</div>}
				{/* Phones hide the placeholder, so search keeps the top of the page while loading. */}
				{isBannerPending && <div className="mt-3 sm:hidden">{renderSearch()}</div>}
				{isProgressLoading && (
					<div role="status" aria-live="polite" className="sr-only">
						<LoaderCircle size={17} aria-hidden="true" className="shrink-0 animate-spin text-brand-text" />
						{t("progressLoading")}
					</div>
				)}
				{(progressUnavailable || progressRefreshFailed) && (
					<div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-500/5 px-4 py-3 text-sm text-main">
						<p>{t(progressRefreshFailed ? "progressRefreshFailed" : "progressUnavailable")}</p>
						<button type="button" onClick={() => { void refreshProgress(true).catch(() => {}); }} className="min-h-11 rounded-lg border border-app bg-surface px-4 py-2 font-semibold text-main transition hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
							{t("retryProgressLoad")}
						</button>
					</div>
				)}
				{/* ==================== OTHER COURSES / DISCOVERY ==================== */}

				<section className="mt-6 pb-10 max-sm:mt-3">
					{/* Desktop: categories in a sticky menu on the left. Smaller screens: the chip row above the cards. */}
					<div className="xl:grid xl:grid-cols-[272px_minmax(0,1fr)] xl:items-start xl:gap-6">
					<aside className="hidden self-stretch border-r border-border-strong/60 pr-6 xl:block">
						<div style={{ top: headerHeight + 16 }} className="sticky">
							<h2 className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-secondary">{t("categoryHeading")}</h2>
							<nav aria-label={t("categoryNavLabel")} className="flex flex-col gap-1">
								{shownCategories.map(category => {
									const isActive = selectedCategory === category;
									const Icon = categoryIcons[category];
									return (
										<button
											key={category}
											type="button"
											aria-pressed={isActive}
											onClick={() => setSelectedCategory(category)}
											className={`flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-left text-sm font-medium transition-all duration-200 focus-visible:outline-2 focus-visible:outline-primary ${isActive ? "border-teal-500/35 bg-primary-soft text-brand-text" : "border-transparent text-secondary hover:bg-hover hover:text-main"}`}
										>
											<Icon className={`h-5 w-5 shrink-0 ${isActive ? "text-primary" : ""}`} strokeWidth={1.8} aria-hidden="true" />
											<span className="min-w-0 flex-1 truncate">{t(`categories.${category}`)}</span>
											<span className={`min-w-8 rounded-full px-2 py-1 text-center text-xs tabular-nums ${isActive ? "bg-teal-500/20 text-brand-text" : "bg-surface-muted text-secondary"}`}>{categoryCounts[category]}</span>
										</button>
									);
								})}
							</nav>
						</div>
					</aside>
					<div className="min-w-0">
						<div style={{ top: headerHeight }} className={`mb-5 flex min-w-0 items-center gap-3 max-sm:mb-3 lg:sticky lg:z-10 lg:bg-page lg:py-2 lg:transition-all lg:duration-300 motion-reduce:transition-none ${filterHidden && !levelMenuOpen ? "lg:pointer-events-none lg:-translate-y-full lg:opacity-0" : ""}`}>
							<h2 className="sr-only text-2xl font-bold text-main xl:not-sr-only xl:min-w-0 xl:truncate">{t("explore")}</h2>
							<div className="flex min-w-0 flex-1 items-center gap-1 xl:hidden">
								{categoryScroll.left && (
									<button
										type="button"
										aria-label={t("previousCategories")}
										onClick={() =>
											categoryNavRef.current?.scrollBy({
												left: -220,
												behavior: "smooth",
											})
										}
										className="hidden h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-b-4 border-app bg-surface text-secondary hover:bg-hover hover:text-main focus-visible:outline-2 focus-visible:outline-primary md:flex"
									>
										<ChevronLeft className="h-5 w-5" />
									</button>
								)}
								<nav
									ref={categoryNavRef}
									aria-label={t("categoryNavLabel")}
									className="flex min-w-0 flex-1 flex-nowrap gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain py-1 touch-pan-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
								>
									{shownCategories.map((category) => {
										const isActive = selectedCategory === category;
										const Icon = categoryIcons[category];
										const count = categoryCounts[category];
										return (
											<button
												key={category}
												type="button"
												aria-pressed={isActive}
												onClick={() => setSelectedCategory(category)}
												className={`relative flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-all duration-200 ${
													isActive
														? "border-teal-500/35 bg-primary-soft text-brand-text"
														: "border-app bg-surface text-secondary hover:bg-hover hover:text-main"
												}`}
											>
												<Icon
													className={`h-4 w-4 shrink-0 ${isActive ? "text-primary" : ""}`}
													strokeWidth={1.8}
												/>
												<span className="whitespace-nowrap">
													{t(`categories.${category}`)}
												</span>
												<span className={`hidden text-xs tabular-nums sm:inline ${isActive ? "text-brand-text" : "text-muted"}`}>
													{count}
												</span>
											</button>
										);
									})}
								</nav>
								{categoryScroll.right && (
									<button
										type="button"
										aria-label={t("nextCategories")}
										onClick={() =>
											categoryNavRef.current?.scrollBy({
												left: 220,
												behavior: "smooth",
											})
										}
										className="hidden h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-b-4 border-app bg-surface text-secondary hover:bg-hover hover:text-main focus-visible:outline-2 focus-visible:outline-primary md:flex"
									>
										<ChevronRight className="h-5 w-5" />
									</button>
								)}
							</div>
							{continueTarget && isWide && (
							// The wrapper's width animates, so the search grows out of the icon and shrinks back.
							<div className={`-m-1 shrink-0 overflow-hidden p-1 transition-[width] duration-300 ease-out motion-reduce:transition-none ${showSearchRow ? "w-[16.5rem] xl:w-[18.5rem]" : "w-12"}`}>
							{showSearchRow ? (
								<div
									className="relative"
									onKeyDown={(event) => { if (event.key === "Escape") closeSearch(); }}
									onBlur={(event) => { if (!search && !event.currentTarget.contains(event.relatedTarget)) setSearchOpen(false); }}
								>
									{renderSearch({ autoFocus: searchOpen, compact: true })}
									<button type="button" onClick={closeSearch} aria-label={t("searchClose")} title={t("searchClose")} className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-secondary transition hover:text-main focus-visible:outline-2 focus-visible:outline-primary">
										<X className="h-4 w-4" aria-hidden="true" />
									</button>
								</div>
							) : (
								<button ref={searchToggleRef} type="button" onClick={() => setSearchOpen(true)} aria-label={t("searchLabel")} title={t("searchLabel")} className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-brand-text transition hover:scale-110 hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary motion-reduce:hover:scale-100">
									{/* A rounder, filled magnifier than the stock icon. */}
									<svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
										<circle cx="10.5" cy="10.5" r="6.5" fill="currentColor" fillOpacity="0.2" />
										<path d="m15.5 15.5 5 5" strokeWidth="3.2" />
									</svg>
								</button>
							)}
							</div>
							)}
							<div className="max-sm:hidden xl:ml-auto">{renderLevelFilter()}</div>
						</div>
						<div className="min-w-0">
							{visibleCourses.length > 0 ? (
								<div className="space-y-6">
								{sections.map(({ category, items, total }) => {
									const Icon = category ? categoryIcons[category] : null;
									return <section key={category || "results"}>
									{category && <div className="mb-3 flex items-center justify-between gap-3"><h3 className="flex items-center gap-2 text-lg font-bold text-main"><Icon size={20} className="shrink-0 text-brand-text" aria-hidden="true" />{t(`categories.${category}`)} <span className="text-sm font-normal text-secondary max-sm:hidden">({total})</span></h3>{items.length > 3 && <button type="button" onClick={() => setSelectedCategory(category)} className="group inline-flex cursor-pointer items-center gap-1 text-sm font-medium max-sm:min-h-11 max-sm:pl-3 text-brand-text hover:underline">{t("viewCategory", { count: total })} <ArrowRight size={16} aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" /></button>}</div>}
									<div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
									{(category ? items.slice(0, 3) : items).map(course => renderCourseCard(course))}
									</div>
								</section>})}
								</div>
							) : (
								<div className="mt-2 rounded-2xl border border-dashed border-app bg-surface/40 px-6 py-14 text-center">
									<p className="text-lg font-semibold text-main">
										{normalizedSearch ||
										selectedLevel === "all" ||
										selectedCategory !== "all"
											? t("noResults")
											: t("noLevelResults")}
									</p>
									{normalizedSearch && (
										<p className="mt-2 text-sm text-secondary">
											{t("tryAnotherSearch")}
										</p>
									)}
								</div>
							)}
						</div>
					</div>
					</div>
				</section>
			</div>
		</main>
	);
}
