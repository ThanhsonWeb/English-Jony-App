"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronRight, Droplet } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useAuth } from "@/app/_contexts/AuthContext";
import { resourceCache } from "@/app/_lib/resourceCache.mjs";
import SeedPicker from "./SeedPicker";
import TreePicture, { TREE_NAMES } from "./TreePicture";
import styles from "../study-tree.module.css";

const STAGES = ["treeSeed", "treeSprout", "treeSmall", "treeBig", "treeBloom"];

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
	const [picking, setPicking] = useState(false);
	const stageLabel = stage => t(stage === 4 && tree.kind === "orange" ? "treeFruit" : STAGES[stage]);
	const name = tree.kind && t(TREE_NAMES[tree.kind]).toLowerCase();
	const finished = Boolean(tree.kind) && tree.nextAt === null;
	const getWater = !finished && !tree.water && !busy && !settling && !failed && Boolean(next);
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

	function planted(newTree) {
		resourceCache.write(userId, "leaderboard:goals", { ...goals, tree: newTree });
		resourceCache.invalidate(userId, "leaderboard:garden");
		setDrops(0);
		setFailed(false);
	}

	return (
		<section className={styles.card} aria-labelledby="rank-tree-title">
			<div className={styles.scene}>
				<TreePicture tree={tree} watered={drops} />
				{/* The mascots keep the learner company beside the pot. */}
				{/* He waits with the can and pours only after the learner waters. The key restarts the pour each time. */}
				<span key={`boy-${drops}`} className={styles.boy} data-pouring={drops > 0 || undefined} aria-hidden="true">
					<Image className={styles.ready} src="/images/garden/boy-wait.webp" width={240} height={360} alt="" unoptimized />
					{/* Closed eyelids only, shown for a moment to blink. */}
					<Image className={styles.lids} src="/images/garden/boy-blink.webp" width={240} height={360} alt="" unoptimized />
					<Image className={styles.pouring} src="/images/garden/boy.webp" width={212} height={360} alt="" unoptimized />
					{drops > 0 && <span className={styles.pour}><i /><i /><i /><i /></span>}
				</span>
				<span className={styles.cat} aria-hidden="true">
					{/* The drawing smiles with closed eyes; the open eyes sit on top and hide to blink. */}
					<Image src="/images/garden/cat.webp" width={275} height={325} alt="" unoptimized />
					<Image className={styles.catEyes} src="/images/garden/cat-eyes.webp" width={275} height={325} alt="" unoptimized />
				</span>
				{drops > 0 && <span key={drops} className={styles.splash} aria-hidden="true"><i /><i /><i /></span>}
			</div>
			<div className={styles.body}>
				<div className={styles.heading}>
					<h2 id="rank-tree-title">{name ? t("treeTitleKind", { name }) : t("treeTitle")}</h2>
					<span className={styles.stage}>{stageLabel(tree.stage)}</span>
				</div>
				<progress className={styles.progress} value={tree.nextAt === null ? 1 : tree.growth - tree.stageStart} max={span} aria-label={t("treeProgress")} />
				<p className={styles.next} role="status">{tree.nextAt === null
					? t("treeFull")
					: t("treeNext", { count: tree.nextAt - tree.growth, stage: stageLabel(tree.stage + 1) })}</p>
				{finished ? <button ref={actionRef} type="button" className={styles.water} aria-haspopup="dialog" onClick={() => setPicking(true)}>
					<span aria-hidden="true">🏡</span>{t("treeStore")}
				</button> : getWater ? <Link ref={actionRef} href={next.href} className={styles.water}>
					<Droplet size={17} aria-hidden="true" />{t("treeGetWater")}<ChevronRight size={17} aria-hidden="true" />
				</Link> :
				/* aria-disabled keeps keyboard focus here after the last drop. With no water, a small bubble says why. */
				<div className={styles.waterWrap}>
					<button ref={actionRef} type="button" className={styles.water} aria-disabled={busy || !tree.water} data-empty={!tree.water || undefined} aria-describedby={!tree.water ? "rank-water-tip" : undefined} onClick={water}>
						<Droplet size={17} aria-hidden="true" />{t("treeWater")}<span className={styles.count}>{tree.water}<span className="sr-only"> {t("treeDrops")}</span></span>
					</button>
					{!tree.water && <span id="rank-water-tip" role="tooltip" className={styles.tip}>{t(questsDone ? "treeTipTomorrow" : "treeTipQuest")}</span>}
				</div>}
				{failed ? <p role="alert" className={styles.error}>{t("treeError")}</p>
					: finished ? tree.water > 0 && <p className={styles.hint}>{t("treeSpare", { count: tree.water })}</p>
						: !tree.water && !getWater && <p className={styles.hint}>{questsDone ? t("treeTomorrow") : t("treeEmpty")}</p>}
				{tree.kind && <Link href="/rank/garden" className={styles.gardenLink}>{t("gardenLink", { count: tree.finished })}<ChevronRight size={16} aria-hidden="true" /></Link>}
			</div>
			{picking && <SeedPicker tree={tree} t={t} onPlanted={planted} onStale={() => refresh(true)}
				onClose={() => { setPicking(false); requestAnimationFrame(() => actionRef.current?.focus()); }} />}
		</section>
	);
}
