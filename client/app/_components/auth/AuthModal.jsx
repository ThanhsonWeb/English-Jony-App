"use client";

import { useEffect, useRef } from "react";

// Sign-in and sign-up shown over the page the visitor was on: the page stays visible behind a blurred backdrop.
// Escape, a click on the backdrop and the card's close button all call onClose.
export default function AuthModal({ children, onClose, labelledBy }) {
	const dialogRef = useRef(null);
	const onCloseRef = useRef(onClose);
	useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

	useEffect(() => {
		const previousFocus = document.activeElement;
		const { overflow } = document.body.style;
		document.body.style.overflow = "hidden";
		dialogRef.current?.focus({ preventScroll: true });

		function handleKeyDown(event) {
			if (event.key === "Escape") onCloseRef.current();
			if (event.key !== "Tab" || !dialogRef.current) return;
			// Keep keyboard focus inside the dialog.
			const focusable = [...dialogRef.current.querySelectorAll("a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex='-1'])")];
			if (!focusable.length) return;
			const first = focusable[0];
			const last = focusable.at(-1);
			if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
				event.preventDefault();
				last.focus();
			} else if (!event.shiftKey && document.activeElement === last) {
				event.preventDefault();
				first.focus();
			}
		}

		window.addEventListener("keydown", handleKeyDown);
		return () => {
			window.removeEventListener("keydown", handleKeyDown);
			document.body.style.overflow = overflow;
			if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
		};
	}, []);

	return (
		<div
			className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto overscroll-contain bg-black/55 p-4 backdrop-blur-md"
			onMouseDown={(event) => { if (event.target === event.currentTarget) onCloseRef.current(); }}
		>
			<div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1} className="my-auto flex w-full max-w-md justify-center outline-none">
				{children}
			</div>
		</div>
	);
}
