// Auth API messages are not locale-aware; translate known validation failures.
export function getAuthErrorMessage(data, t, fallback) {
	const message = data.message || "";
	if (data.code === "signupUnavailable") return t("signupUnavailable");
	if (data.code === "passwordTooLong") return t("passwordTooLong");
	if (data.error?.code === 11000 || message.includes("đã được sử dụng")) return t("emailInUse");
	const rules = [
		["Vui lòng nhập đầy đủ email và mật khẩu", "credentialsRequired"],
		["Email hoặc mật khẩu không chính xác", "invalidCredentials"],
		["name must have at least 3 characters", "nameLength"],
		["maximum 20 characters", "nameLength"],
		["please provide a valid email", "validEmail"],
		["user must have an email", "validEmail"],
		["Password must be at least 8 characters", "passwordLength"],
		["Password must be at most 72 UTF-8 bytes", "passwordTooLong"],
		["Passwords are not the same", "passwordMismatch"],
	];
	// Case-insensitive: the server also sends "Please provide a valid email."
	const lower = message.toLowerCase();
	const keys = new Set(rules.filter(([text]) => lower.includes(text.toLowerCase())).map(([, key]) => key));
	return keys.size ? [...keys].map(key => t(key)).join(" ") : t(fallback);
}
