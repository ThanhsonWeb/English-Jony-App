"use client";

import Image from "next/image";
import { useState } from "react";
import { a2LocalFallback } from "../_lib/dialogue/a2R2Media.mjs";
import { mediaFallback } from "../_lib/media.mjs";

export default function A2MediaImage({ src, alt, ...props }) {
	const [failedSrc, setFailedSrc] = useState(null);
	// If the media host fails, show the /public copy instead.
	const fallback = failedSrc === src ? mediaFallback(src) : null;
	return <Image {...props} alt={alt} src={fallback || src} unoptimized={Boolean(a2LocalFallback(src))} onError={() => setFailedSrc(src)} />;
}
