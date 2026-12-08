// Server-only: used by proxy.js. The secret must never reach browser code.
const IP_HEADER = "x-sj-client-ip";
const SECRET_HEADER = "x-sj-proxy-secret";

// Vercel sets x-real-ip itself, so a visitor cannot choose it there.
export function clientIdentityHeaders(incoming, secret) {
	const ip = incoming.get("x-real-ip");
	return secret && ip ? { [IP_HEADER]: ip, [SECRET_HEADER]: secret } : {};
}

// Copy of the request headers with any visitor-supplied identity replaced.
export function apiRequestHeaders(incoming, secret) {
	const headers = new Headers(incoming);
	headers.delete(IP_HEADER);
	headers.delete(SECRET_HEADER);
	for (const [name, value] of Object.entries(clientIdentityHeaders(incoming, secret))) {
		headers.set(name, value);
	}
	return headers;
}
