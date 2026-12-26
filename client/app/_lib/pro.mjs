// Display only: the server decides what a Pro account may do.
export function isProActive(user, now = Date.now()) {
	return Boolean(user?.proUntil) && new Date(user.proUntil).getTime() > now;
}
