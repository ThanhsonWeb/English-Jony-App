"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useAuth } from "@/app/_contexts/AuthContext";
import TreePicture, { TREE_KINDS, TREE_NAMES, finishedTree } from "./TreePicture";
import styles from "../study-tree.module.css";

// Moves the finished tree to the garden and starts a new one. A native dialog gives Escape and focus handling.
export default function SeedPicker({ tree, onPlanted, onStale, onClose, t }) {
	const { captureSession, isCurrentSession } = useAuth();
	const dialogRef = useRef(null);
	const busyRef = useRef(false);
	// Suggest the next kind, so the garden does not fill up with one plant.
	const [kind, setKind] = useState(TREE_KINDS[(TREE_KINDS.indexOf(tree.kind) + 1) % TREE_KINDS.length]);
	const [busy, setBusy] = useState(false);
	const [failed, setFailed] = useState(false);

	useEffect(() => { if (!dialogRef.current.open) dialogRef.current.showModal(); }, []);

	async function plant(event) {
		event.preventDefault();
		if (busyRef.current) return;
		busyRef.current = true;
		const session = captureSession();
		setBusy(true);
		setFailed(false);
		try {
			const response = await fetch("/api/v1/leaderboard/tree/plant", {
				method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind }),
			});
			if (!isCurrentSession(session)) return;
			// Another tab already planted: just show the real tree.
			if (response.status === 409) { await onStale(); dialogRef.current?.close(); return; }
			if (!response.ok) throw new Error("saveError");
			onPlanted((await response.json()).data.tree);
			dialogRef.current?.close();
		} catch {
			setFailed(true);
		} finally {
			busyRef.current = false;
			setBusy(false);
		}
	}

	return (
		<dialog ref={dialogRef} className={styles.picker} aria-labelledby="seed-picker-title" onClose={onClose}
			onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
			<form className={styles.pickerForm} onSubmit={plant}>
				<div className={styles.pickerHeading}>
					<h2 id="seed-picker-title">{t("seedTitle")}</h2>
					<button type="button" className={styles.pickerClose} aria-label={t("seedClose")} onClick={() => dialogRef.current?.close()}><X size={20} aria-hidden="true" /></button>
				</div>
				<p className={styles.pickerText}>{t("seedText", { name: t(TREE_NAMES[tree.kind]).toLowerCase() })}</p>
				<div className={styles.seeds} role="radiogroup" aria-labelledby="seed-picker-title">
					{TREE_KINDS.map(value => <label key={value} className={styles.seed}>
						<input type="radio" name="seed" value={value} checked={kind === value} onChange={() => setKind(value)} />
						<span className={styles.seedPicture}><TreePicture tree={finishedTree(value)} /></span>
						<span className={styles.seedName}>{t(TREE_NAMES[value])}</span>
					</label>)}
				</div>
				<button type="submit" className={styles.water} aria-disabled={busy}>🌱 {t("seedPlant", { name: t(TREE_NAMES[kind]).toLowerCase() })}</button>
				{failed && <p role="alert" className={styles.error}>{t("seedError")}</p>}
			</form>
		</dialog>
	);
}
