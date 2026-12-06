// Keep only explanations that contain an identifiable language-learning point.
export function isUsefulBlankFeedback(value) {
	if (typeof value !== 'string' || !value.trim()) return false;
	if (/điền\s+.{0,80}\s+vào ô|fill\s+(?:in\s+)?(?:the\s+)?blank|listen (?:again|for)|nghe lại câu/i.test(value)) return false;
	return /nghĩa là|dùng để|dùng với|động từ|danh từ|tính từ|giới từ|ngữ pháp|thì hiện tại|dạng nguyên mẫu|mạo từ|cấu trúc|phát âm|means\b|refers to|used (?:to|with|for)|verb\b|noun\b|adjective\b|preposition\b|tense\b|grammar\b|plural\b|singular\b|contraction\b|expresses\b|describes\b|asks\b/i.test(value);
}
