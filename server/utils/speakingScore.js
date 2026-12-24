// Copy of client/app/_lib/speakingScore.mjs for the server; parity is covered by tests/speechTranscription.test.js.

// Share of the sentence's words the learner must say for the line to pass.
const SPEAKING_PASS_RATIO = 0.8;

const NUMBER_VALUES = {
	zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
	ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
	seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
	sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const ORDINAL_VALUES = {
	first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9,
	tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15,
	sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19, twentieth: 20, thirtieth: 30,
	fortieth: 40, fiftieth: 50, sixtieth: 60, seventieth: 70, eightieth: 80, ninetieth: 90,
};
const SCALES = { thousand: 1_000, million: 1_000_000 };
const CURRENCIES = { $: "dollar", "£": "pound", "€": "euro" };
// Whole words a transcript may write differently from the lesson text.
const SAME_WORDS = {
	ok: "okay", dollars: "dollar", pounds: "pound", euros: "euro", cents: "cent",
	lb: "pound", lbs: "pound", mr: "mister", mrs: "missus", dr: "doctor", "%": "percent",
};
const CONTRACTIONS = {
	"can't": "can not", cannot: "can not", "won't": "will not", "shan't": "shall not", "let's": "let us",
	// Written without the apostrophe; only forms that are not also ordinary words ("were", "its", "ill").
	cant: "can not", dont: "do not", doesnt: "does not", didnt: "did not", isnt: "is not", arent: "are not",
	wasnt: "was not", werent: "were not", havent: "have not", hasnt: "has not", couldnt: "could not",
	shouldnt: "should not", wouldnt: "would not", im: "i am", youre: "you are", theyre: "they are",
	youve: "you have", weve: "we have", theyve: "they have", youll: "you will", theyll: "they will",
	thats: "that is", whats: "what is", wheres: "where is", theres: "there is", heres: "here is",
};
// Only these take "'s" = "is"; "Anna's" stays one word.
const IS_WORDS = new Set(["it", "that", "what", "where", "who", "there", "here", "he", "she", "how", "when", "why", "this"]);
const SUFFIXES = [["n't", " not"], ["'re", " are"], ["'ve", " have"], ["'ll", " will"], ["'d", " would"], ["'m", " am"]];

function splitContraction(word) {
	if (CONTRACTIONS[word]) return CONTRACTIONS[word];
	for (const [suffix, full] of SUFFIXES) {
		if (word.length > suffix.length && word.endsWith(suffix)) return word.slice(0, -suffix.length) + full;
	}
	if (word.endsWith("'s") && IS_WORDS.has(word.slice(0, -2))) return `${word.slice(0, -2)} is`;
	return word;
}

// One written token ("$22.50", "10:45", "I'm", "forty-five") -> plain words before numbers are joined.
function tokenWords(token) {
	let text = String(token).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘`]/g, "'")
		.replace(/(\d),(?=\d{3}\b)/g, "$1")
		.replace(/([$£€])(\d+)(?:\.(\d+))?/g, (_, sign, whole, part) => ` ${whole} ${CURRENCIES[sign]} ${part ? Number(part) : ""} `)
		.replace(/(\d{1,2}):(\d{2})/g, (_, hour, minute) => ` ${Number(hour)} ${minute === "00" ? "oclock" : minute[0] === "0" ? `oh ${minute[1]}` : minute} `)
		.replace(/\b([ap])\.\s?m\b\.?/g, "$1m")
		.replace(/(\d)\s?([ap]m)\b/g, "$1 $2")
		.replace(/(\d)\.(\d)/g, "$1 point $2")
		.replace(/%/g, " % ")
		.replace(/&/g, " and ")
		.replace(/[^a-z0-9'%\s]+/g, " ");
	const words = [];
	for (const raw of text.split(/\s+/)) {
		const word = raw.replace(/^'+|'+$/g, "");
		if (!word) continue;
		for (const part of splitContraction(word).split(" ")) {
			const plain = part.replace(/'/g, "");
			const ordinal = plain.match(/^(\d+)(?:st|nd|rd|th)$/);
			if (ordinal) { words.push(`#${Number(ordinal[1])}`); continue; }
			for (const piece of plain.replace(/([a-z])(\d)/g, "$1 $2").replace(/(\d)([a-z])/g, "$1 $2").split(" ")) {
				if (!piece) continue;
				words.push(/^\d+$/.test(piece) ? String(Number(piece)) : SAME_WORDS[piece] ?? piece);
			}
		}
	}
	return words;
}

function numberKind(word) {
	const value = NUMBER_VALUES[word] ?? ORDINAL_VALUES[word];
	if (value === undefined) return null;
	return { value, ordinal: word in ORDINAL_VALUES, kind: value < 10 ? "unit" : value < 20 ? "teen" : "tens" };
}

// Reads the longest number said in words from `start` ("twenty-two", "one thousand two hundred").
// "ten forty-five" stays two numbers, the way a time is said.
function readNumber(items, start) {
	let total = 0;
	let group = 0;
	let last = null;
	let hundred = false;
	let end = start;
	let ordinal = false;
	for (let i = start; i < items.length && !ordinal; i += 1) {
		const word = items[i].word;
		if (word === "and" && (last === "hundred" || last === "scale") && numberKind(items[i + 1]?.word)) continue;
		if (word === "hundred") {
			if ((last !== "unit" && last !== "teen") || hundred) break;
			group *= 100; hundred = true; last = "hundred"; end = i + 1;
			continue;
		}
		if (SCALES[word]) {
			if (!last || last === "scale") break;
			total += (group || 1) * SCALES[word]; group = 0; hundred = false; last = "scale"; end = i + 1;
			continue;
		}
		const number = numberKind(word);
		if (!number) break;
		const fits = last === null || last === "hundred" || last === "scale" || (last === "tens" && number.kind === "unit");
		if (!fits || (number.value === 0 && last !== null)) break;
		group += number.value;
		last = last === "tens" ? "tensunit" : number.kind;
		ordinal = number.ordinal;
		end = i + 1;
	}
	if (end === start) return null;
	const value = total + group;
	return { end, word: ordinal ? `#${value}` : String(value) };
}

// Text -> comparable words, each remembering which written tokens it came from.
function speakingWords(text) {
	const tokens = String(text ?? "").split(/\s+/).filter(Boolean);
	const items = tokens.flatMap((token, index) => tokenWords(token).map((word) => ({ word, from: [index] })));
	const words = [];
	for (let i = 0; i < items.length;) {
		const number = numberKind(items[i].word) ? readNumber(items, i) : null;
		if (number) {
			words.push({ word: number.word, from: [...new Set(items.slice(i, number.end).flatMap((item) => item.from))] });
			i = number.end;
		} else {
			words.push(items[i]);
			i += 1;
		}
	}
	return { tokens, words };
}

// Compares what the learner said (text from speech recognition) with the sentence they had to say.
// Every word of the sentence is marked as said or not, so the screen can colour it word by word.
function scoreSpeaking(target, heard) {
	const { tokens, words: targetWords } = speakingWords(target);
	const heardWords = speakingWords(heard).words.map((item) => item.word);

	// Longest run of target words that also appear, in order, in what was heard.
	const rows = targetWords.length;
	const cols = heardWords.length;
	const table = Array.from({ length: rows + 1 }, () => new Array(cols + 1).fill(0));
	const same = (i, j) => targetWords[i].word === heardWords[j];
	for (let i = rows - 1; i >= 0; i -= 1) {
		for (let j = cols - 1; j >= 0; j -= 1) {
			table[i][j] = same(i, j) ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
		}
	}
	const said = new Array(rows).fill(false);
	for (let i = 0, j = 0; i < rows && j < cols;) {
		if (same(i, j)) { said[i] = true; i += 1; j += 1; }
		else if (table[i + 1][j] >= table[i][j + 1]) i += 1;
		else j += 1;
	}

	// A written token is right when every word it turned into was said.
	const counted = new Array(tokens.length).fill(false);
	const ok = new Array(tokens.length).fill(true);
	targetWords.forEach((item, i) => item.from.forEach((index) => {
		counted[index] = true;
		if (!said[i]) ok[index] = false;
	}));
	const words = tokens.map((word, index) => ({
		word,
		// A token with nothing to say (a dash, for example) is never held against the learner.
		ok: counted[index] ? ok[index] : true,
	}));
	const total = counted.filter(Boolean).length;
	const correct = words.filter((item, index) => counted[index] && item.ok).length;
	const accuracy = total ? correct / total : 0;
	return {
		words,
		accuracy,
		passed: total > 0 && accuracy >= SPEAKING_PASS_RATIO,
		heardAnything: heardWords.length > 0,
	};
}

module.exports = { SPEAKING_PASS_RATIO, speakingWords, scoreSpeaking };
