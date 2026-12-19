import Image from "next/image";
import { Be_Vietnam_Pro } from "next/font/google";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight, BookOpen, Bookmark, CalendarCheck, Check, Headphones, Play, Volume2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { getLocalizedDialogueValue } from "@/app/_lib/dialogue/localization";
import { lessonData, legacyCourseIds } from "./dialogue/_data/lessonData";
import HeroDemo from "./HeroDemo";
import styles from "./home.module.css";

// Drawn for Vietnamese, so the stacked accents in the headline have room.
const headingFont = Be_Vietnam_Pro({ subsets: ["latin", "vietnamese"], weight: "700" });

const features = [
	{ key: "dialogues", href: "/dialogue" },
	{ key: "vocabulary", href: "/wordlist" },
	{ key: "review", href: "/wordlist" },
];
const steps = ["choose", "listen", "save", "review"];

const heroDescriptionTags = Object.fromEntries(["listen", "save", "practise", "rank"].map(key => [key, (text) => <strong data-kind={key}>{text}</strong>]));

function Waveform() {
	return <span className={styles.waveform}>{[12, 22, 34, 18, 42, 27, 14].map((height, index) => <i key={index} style={{ height }} />)}</span>;
}

export default async function Home() {
	const [t, notebook, locale] = await Promise.all([getTranslations("Home"), getTranslations("Notebook"), getLocale()]);
	const courses = Object.values(lessonData).filter((course) => !legacyCourseIds.includes(course.id)).slice(0, 5);
	return (
		<main className={styles.home}>
			<div className={styles.container}>
				<section className={styles.hero} aria-labelledby="home-title">
					<div className={styles.heroCopy}>
						<p className={styles.eyebrow}><Headphones size={14} aria-hidden="true" />{t("eyebrow")}</p>
						<h1 id="home-title" className={headingFont.className}>
							<span className="max-sm:hidden">{t.rich("heroTitle", { accent: (text) => <span data-accent>{text}</span> })}</span>
							<span className="sm:hidden">{t.rich("heroTitleShort", { accent: (text) => <span data-accent>{text}</span> })}</span>
						</h1>
						<p className={`${styles.heroDescription} max-sm:hidden`}>{t.rich("heroDescription", heroDescriptionTags)}</p>
						<p className={`${styles.heroDescription} sm:hidden`}>{t.rich("heroDescriptionShort", heroDescriptionTags)}</p>
						<div className={styles.ctas}>
							<Link href="/dialogue?onboarding=start" className={styles.primary}>{t("startLearning")}<ArrowRight size={18} aria-hidden="true" /></Link>
							<Link href="/dialogue" className={styles.secondary}>{t("exploreDialogues")}</Link>
						</div>
						<ul className={styles.points}>
							{["free", "dialogues", "listen", "review"].map(key => <li key={key}><Check size={18} aria-hidden="true" />{t(`points.${key}`)}</li>)}
						</ul>
					</div>
					<div className={styles.heroArt}><Image src="/home/hero.png" alt="" fill priority sizes="(max-width: 1023px) 100vw, 740px" /></div>
					<HeroDemo poster={locale === "en" ? "/home/lesson-screen-en.jpg" : "/home/lesson-screen.jpg"} labels={{ video: t("demoVideo"), play: t("demoPlay"), pause: t("demoPause"), mute: t("demoMute"), unmute: t("demoUnmute") }} />
				</section>
				<section className={styles.features} aria-label={t("featuresLabel")}>
					{features.map(({ key, href }) => (
						<Link href={href} className={styles.feature} key={key}>
							<div className={styles.featureArt} data-kind={key} aria-hidden="true">
								{key === "dialogues" && <Image src={courses[1].dialogues[0]?.thumbnail || courses[1].image} alt="" fill sizes="420px" />}
								{key === "vocabulary" && <div className={styles.wordCard}><strong>coffee <Volume2 size={20} /></strong><span>/ˈkɒfi/</span><small>{t("coffeeMeaning")}</small></div>}
								{key === "review" && <div className={styles.modeStack}><span>{notebook("flashcard")}</span><span>{notebook("quiz")}</span><span>{notebook("write")}</span></div>}
							</div>
							<h2>{t(`features.${key}.title`)}</h2>
							<p>{t(`features.${key}.description`)}</p>
						</Link>
					))}
				</section>
				<section className={styles.how} aria-labelledby="how-title">
					<div className={styles.sectionHeading}><p className={styles.kicker}>{t("howEyebrow")}</p><h2 id="how-title">{t("howTitle")}</h2><p>{t("howDescription")}</p></div>
					<ol className={styles.steps}>
						{steps.map((key, index) => <li key={key}>
							<div className={styles.stepArt} aria-hidden="true"><span className={styles.stepNumber}>0{index + 1}</span>
								{key === "choose" && <Image src="/home/hero.png" alt="" fill sizes="240px" className={styles.stepImage} />}
								{key === "listen" && <><Waveform /><span className={styles.play}><Play size={22} fill="currentColor" /></span></>}
								{key === "save" && <><span className={styles.savedWord}>{t("newWord")}<small>{t("savedToNotebook")}</small></span><Bookmark className={styles.bookmark} size={25} fill="currentColor" /></>}
								{key === "review" && <span className={styles.calendar}><CalendarCheck size={44} /><Check size={22} /></span>}
							</div><h3>{t(`steps.${key}.title`)}</h3><p>{t(`steps.${key}.description`)}</p>
						</li>)}
					</ol>
				</section>
				<section className={styles.topics} aria-labelledby="topics-title">
					<div className={styles.topicsHeading}><div><p className={styles.eyebrow}><Headphones size={12} aria-hidden="true" />{t("topicsEyebrow")}</p><h2 id="topics-title">{t("topicsTitle")}</h2><p>{t("topicsDescription")}</p></div><Link href="/dialogue" className={styles.viewAll}>{t("viewAll")}<ArrowRight size={16} aria-hidden="true" /></Link></div>
					<div className={styles.topicGrid}>{courses.map((course) => {
						const title = getLocalizedDialogueValue(course, "title", locale);
						return <Link href={`/dialogue/${course.id}`} key={course.id} className={styles.topic}><div className={styles.topicImage}><Image src={course.dialogues[0]?.thumbnail || course.image} alt="" fill sizes="(max-width: 640px) 45vw, (max-width: 900px) 30vw, 230px" /></div><h3>{title}</h3></Link>;
					})}</div>
				</section>
				<section className={styles.closing}><BookOpen size={26} aria-hidden="true" /><div><h2>{t("closingTitle")}</h2><p>{t("closingDescription")}</p></div><Link href="/dialogue?onboarding=start" className={styles.primary}>{t("startLearning")}<ArrowRight size={18} aria-hidden="true" /></Link></section>
			</div>
		</main>
	);
}
