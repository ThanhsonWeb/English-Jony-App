"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";

// Clicking the small photo shows it large. A native dialog gives Escape and focus handling.
export default function AvatarZoom({ url, name, children }) {
	const t = useTranslations("Profile");
	const dialogRef = useRef(null);
	return (
		<>
			<button
				type="button"
				aria-haspopup="dialog"
				aria-label={t("viewAvatar")}
				title={t("viewAvatar")}
				onClick={() => dialogRef.current?.showModal()}
				className="block shrink-0 cursor-zoom-in rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
			>
				{children}
			</button>
			<dialog
				ref={dialogRef}
				aria-label={name}
				onClick={(event) => event.currentTarget.close()}
				// Escape closes only the photo, not a popup underneath it.
				onKeyDown={(event) => { if (event.key === "Escape") event.stopPropagation(); }}
				className="m-auto cursor-zoom-out overflow-visible border-0 bg-transparent p-0 backdrop:bg-black/80"
			>
				{/* Google serves a 96px photo by default, so ask for a larger one here. */}
				{/* eslint-disable-next-line @next/next/no-img-element */}
				<img
					src={url.replace(/=s\d+-c$/, "=s640-c")}
					alt={name}
					loading="lazy"
					referrerPolicy="no-referrer"
					className="aspect-square w-[min(85vw,75dvh,30rem)] rounded-full object-cover"
				/>
				<button type="button" aria-label={t("close")} className="absolute right-3 top-3 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-xl" style={{ backgroundColor: "rgba(0,0,0,0.6)", color: "#fff" }}>
					✕
				</button>
			</dialog>
		</>
	);
}
