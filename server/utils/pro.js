const DAY_MS = 24 * 60 * 60 * 1000;
// Days added by each plan an admin can switch on.
const PRO_PLAN_DAYS = Object.freeze({ month: 30, year: 365 });

function isPro(user, now = new Date()) {
	return Boolean(user?.proUntil) && new Date(user.proUntil).getTime() > now.getTime();
}

// Renewing early keeps the days that are left.
function extendPro(user, plan, now = new Date()) {
	const start = isPro(user, now) ? new Date(user.proUntil).getTime() : now.getTime();
	return new Date(start + PRO_PLAN_DAYS[plan] * DAY_MS);
}

module.exports = { PRO_PLAN_DAYS, isPro, extendPro };
