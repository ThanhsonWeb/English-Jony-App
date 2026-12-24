// Courses where the speaking practice is switched on: the everyday dialogue courses, A1 and A2.
// Story courses wait for now (character names are often misheard; some A1 lines still need fixing).
const SPEAKING_LESSONS = new Set([
	"greetings-and-introductions-v6", "greetings-and-introductions-a2-v4",
	"coffee-shop-v6", "coffee-shop-a2-v4",
	"grocery-store-v6", "grocery-store-a2-v4",
	"restaurant-v6", "restaurant-a2-v4",
	"asking-for-directions-v6", "asking-for-directions-a2-v4",
	"walk-in-the-park-v6", "walk-in-the-park-a2-v4",
	"at-the-airport-v6", "at-the-airport-a2-v4",
	"arriving-in-chicago-v6", "arriving-in-chicago-a2-v4",
]);

export function isSpeakingEnabled(lessonId) {
	return SPEAKING_LESSONS.has(lessonId);
}
