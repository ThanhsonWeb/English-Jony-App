// Browser validation bubbles follow the browser's language, not the page locale.
// On the VI site, replace them with our own messages; EN keeps browser defaults.
export function validityMessageKey(validity) {
	if (validity.valueMissing) return "fieldRequired";
	if (validity.typeMismatch) return "validEmail";
	if (validity.tooShort) return "passwordLength";
	return null;
}

export function localizedValidityProps(t, locale) {
	if (locale !== "vi") return {};
	return {
		onInvalid: (event) => {
			const key = validityMessageKey(event.currentTarget.validity);
			if (key) event.currentTarget.setCustomValidity(t(key));
		},
		// A custom message keeps the field invalid until it is cleared.
		onInput: (event) => event.currentTarget.setCustomValidity(""),
	};
}
