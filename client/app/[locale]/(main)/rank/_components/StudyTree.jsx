"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronRight, Droplet } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useAuth } from "@/app/_contexts/AuthContext";
import { resourceCache } from "@/app/_lib/resourceCache.mjs";
import styles from "../study-tree.module.css";

const STAGES = ["treeSeed", "treeSprout", "treeSmall", "treeBig", "treeBloom"];
// Plant size at the start and end of each stage, so every drop makes it a little bigger.
const SIZES = [[.75, 1.2], [.8, 1.4], [.65, .95], [.74, 1], [1, 1]];
const FLOWERS = [[72, 48], [96, 28], [122, 40], [134, 62], [108, 60], [82, 70], [62, 66], [118, 76]];

const Leaf = ({ x, y, turn, size = 1, fill = "#4caf6d" }) => (
	<path d="M0 0C6-11 20-12 27-4 20 6 8 7 0 0Z" fill={fill} transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`} />
);

// A small window scene: day, warm evening or night, coloured by the theme in the stylesheet.
// The view box holds the whole plant; the scenery runs past it to fill wide and tall frames.
function TreePicture({ tree, watered }) {
	const { stage, growth, stageStart, nextAt } = tree;
	const progress = nextAt === null ? 1 : (growth - stageStart) / (nextAt - stageStart);
	const size = SIZES[stage][0] + (SIZES[stage][1] - SIZES[stage][0]) * progress;
	// The big tree takes the longest, so buds show up one by one before it blooms.
	const buds = stage === 3 ? FLOWERS.slice(0, Math.floor(progress * (FLOWERS.length + 1))) : [];
	return (
		<svg viewBox="42 2 116 158" preserveAspectRatio="xMidYMax meet" aria-hidden="true" className={styles.picture}>
			<rect x="-200" y="-140" width="600" height="300" className={styles.sky} />
			<g className={styles.stars}>{[[58, 16], [82, 40], [116, 12], [48, 58], [152, 52], [-20, 20], [220, 18]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.3" />)}</g>
			<circle cx="142" cy="22" r="12" className={styles.sun} />
			{/* Covers part of the sun to make a crescent moon at night. */}
			<circle cx="136" cy="18" r="10" className={styles.moonShade} />
			{[[62, 24], [-8, 48], [212, 40]].map(([x, y]) => <g key={x} className={styles.cloud}><ellipse cx={x} cy={y} rx="14" ry="6" /><ellipse cx={x + 7} cy={y - 5} rx="9" ry="6" /></g>)}
			<path d="M-200 112Q-130 88 -60 110T60 108T200 104T400 108V160H-200Z" className={styles.hill} />
			<rect x="-200" y="142" width="600" height="18" className={styles.ground} />
			<rect x="-200" y="142" width="600" height="3" className={styles.groundTop} />
			<g key={stage} className={styles.size} style={{ transform: `translate(100px, 114px) scale(${size}) translate(-100px, -114px)` }}>
			<g key={watered} className={watered && growth > stageStart ? styles.nudge : styles.plant}>
				{stage === 0 && <><ellipse cx="100" cy="102" rx="11" ry="8" fill="#b9824f" /><path d="M94 99q5-4 10-1" stroke="#e3b98a" strokeWidth="2" fill="none" strokeLinecap="round" /><path d="M100 95Q99 90 103 87" stroke="#4caf6d" strokeWidth="3" fill="none" strokeLinecap="round" /></>}
				{stage === 1 && <><path d="M100 114Q99 102 100 92" stroke="#3f9a5d" strokeWidth="4" fill="none" strokeLinecap="round" /><Leaf x={100} y={94} turn={-22} /><Leaf x={100} y={94} turn={-152} fill="#62c283" /></>}
				{stage === 2 && <><path d="M100 114Q97 88 101 58" stroke="#3f9a5d" strokeWidth="4.5" fill="none" strokeLinecap="round" />
					<Leaf x={99} y={98} turn={-14} size={1.15} /><Leaf x={99} y={92} turn={-160} size={1.15} fill="#62c283" />
					<Leaf x={99} y={78} turn={-24} size={1.05} fill="#62c283" /><Leaf x={99} y={73} turn={-150} size={1.05} />
					<Leaf x={101} y={60} turn={-48} size={.95} /><Leaf x={101} y={60} turn={-122} size={.95} fill="#62c283" /></>}
				{stage >= 3 && <><path d="M94 116Q97 92 95 74L105 74Q103 92 106 116Z" fill="#8a5a34" />
					<path d="M99 86L82 70M101 82L118 66" stroke="#8a5a34" strokeWidth="4" strokeLinecap="round" />
					<g fill="#3f9a5d"><circle cx="74" cy="62" r="20" /><circle cx="126" cy="62" r="20" /><circle cx="100" cy="66" r="22" /></g>
					<g fill="#4caf6d"><circle cx="84" cy="44" r="20" /><circle cx="116" cy="44" r="20" /><circle cx="100" cy="34" r="19" /></g>
					<g fill="#7ed39a" opacity=".7"><circle cx="90" cy="32" r="7" /><circle cx="112" cy="42" r="6" /><circle cx="76" cy="54" r="5" /></g></>}
				{buds.map(([x, y]) => <g key={`${x}-${y}`}><circle cx={x} cy={y} r="3.4" fill="#ff9fc0" /><circle cx={x - 1} cy={y - 1} r="1.2" fill="#ffd3e2" /></g>)}
				{stage === 4 && FLOWERS.map(([x, y]) => <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
					{[0, 72, 144, 216, 288].map(turn => <circle key={turn} cy="-3.6" r="3.1" fill="#ff9fc0" transform={`rotate(${turn})`} />)}<circle r="2.2" fill="#ffe08a" />
				</g>)}
			</g>
			</g>
			<path d="M72 114H128L121 148Q120 151 117 151H83Q80 151 79 148Z" fill="#d9783f" />
			<path d="M121 114H128L121 148Q120 151 117 151H110Z" fill="#b95f2c" opacity=".6" />
			<rect x="68" y="108" width="64" height="11" rx="4" fill="#e58b52" />
			<path d="M76 109Q100 103 124 109Z" fill="#5d3b22" />
		</svg>
	);
}

export default function StudyTree({ goals, userId, questsDone, next, refresh, t }) {
	const { captureSession, isCurrentSession } = useAuth();
	const { tree } = goals;
	const busyRef = useRef(false);
	const actionRef = useRef(null);
	const settleTimer = useRef(null);
	const [settling, setSettling] = useState(false);
	const [drops, setDrops] = useState(0);
	const [busy, setBusy] = useState(false);
	const [failed, setFailed] = useState(false);
	const stageName = t(STAGES[tree.stage]);
	const getWater = !tree.water && !busy && !settling && !failed && Boolean(next);
	const span = tree.nextAt === null ? 1 : tree.nextAt - tree.stageStart;

	useEffect(() => () => clearTimeout(settleTimer.current), []);

	// Keep the button for a moment after watering, so a fast extra tap does not open the quest link.
	function settle() {
		clearTimeout(settleTimer.current);
		setSettling(true);
		settleTimer.current = setTimeout(() => {
			const focused = document.activeElement === actionRef.current;
			setSettling(false);
			if (focused) requestAnimationFrame(() => actionRef.current?.focus());
		}, 1500);
	}

	async function water() {
		if (busyRef.current || !tree.water) return;
		busyRef.current = true;
		const session = captureSession();
		setBusy(true);
		setFailed(false);
		try {
			const response = await fetch("/api/v1/leaderboard/tree/water", { method: "POST", credentials: "include" });
			if (!isCurrentSession(session)) return;
			// Another tab used the last drop: just show the real numbers.
			if (response.status === 409) { settle(); await refresh(true); return; }
			if (!response.ok) throw new Error("saveError");
			const watered = (await response.json()).data.tree;
			settle();
			resourceCache.write(userId, "leaderboard:goals", { ...goals, tree: watered });
			setDrops(count => count + 1);
		} catch {
			setFailed(true);
		} finally {
			busyRef.current = false;
			setBusy(false);
		}
	}

	return (
		<section className={styles.card} aria-labelledby="rank-tree-title">
			<div className={styles.scene}>
				<TreePicture tree={tree} watered={drops} />
				{drops > 0 && <span key={drops} className={styles.splash} aria-hidden="true"><i /><i /><i /></span>}
			</div>
			<div className={styles.body}>
				<div className={styles.heading}>
					<h2 id="rank-tree-title">{t("treeTitle")}</h2>
					<span className={styles.stage}>{stageName}</span>
				</div>
				<progress className={styles.progress} value={tree.nextAt === null ? 1 : tree.growth - tree.stageStart} max={span} aria-label={t("treeProgress")} />
				<p className={styles.next} role="status">{tree.nextAt === null
					? t("treeFull", { count: tree.growth })
					: t("treeNext", { count: tree.nextAt - tree.growth, stage: t(STAGES[tree.stage + 1]) })}</p>
				{getWater ? <Link ref={actionRef} href={next.href} className={styles.water}>
					<Droplet size={17} aria-hidden="true" />{t("treeGetWater")}<ChevronRight size={17} aria-hidden="true" />
				</Link> :
				/* aria-disabled keeps keyboard focus here after the last drop. */
				<button ref={actionRef} type="button" className={styles.water} aria-disabled={busy || !tree.water} data-empty={!tree.water || undefined} onClick={water}>
					<Droplet size={17} aria-hidden="true" />{t("treeWater")}<span className={styles.count}>{tree.water}<span className="sr-only"> {t("treeDrops")}</span></span>
				</button>}
				{failed ? <p role="alert" className={styles.error}>{t("treeError")}</p>
					: !tree.water && <p className={styles.hint}>{questsDone ? t("treeTomorrow") : next ? t("treeNextQuest", { quest: next.name }) : t("treeEmpty")}</p>}
			</div>
		</section>
	);
}
