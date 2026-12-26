export const PRO_QR = "/images/pro-qr.png";
// Must match the account inside the QR image.
export const PRO_ACCOUNT = { bank: "VPBank", name: "NGUYEN THANH SON", number: "258471008" };
export const PRO_PLANS = [
	{ id: "month", price: 39000, days: 30 },
	{ id: "year", price: 299000, days: 365, perMonth: 24900, savePercent: 36 },
];

export function formatVnd(amount, locale) {
	return `${new Intl.NumberFormat(locale).format(amount)}đ`;
}

// Some banking apps reject "@" in the transfer note.
export function plainMemo(email) {
	return email.replace("@", " ");
}

// Display only: the server decides what a Pro account may do.
export function isProActive(user, now = Date.now()) {
	return Boolean(user?.proUntil) && new Date(user.proUntil).getTime() > now;
}
