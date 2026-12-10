import dictionary from "./dictionary-v3.json" with { type: "json" };
import lemmaMap from "./lemma-map.json" with { type: "json" };
import phrases from "./phrases.json" with { type: "json" };
// Hand-checked A1–A2 entries. Append new batches to this file.
import studyJony from "./dictionary-studyjony.json" with { type: "json" };

function normalize(text = "") {
  return text
    .toLowerCase()
    .trim()
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .replace(/[.,!?;:"()]/g, "");
}

export const maxPhraseWords = Math.max(
  ...Object.keys(phrases).map((phrase) => phrase.split(" ").length),
);

export function lookupWord(text) {
  const key = normalize(text);

  if (Object.hasOwn(phrases, key)) {
    return {
      text: key,
      source: "phrase",
      ...phrases[key],
    };
  }

  if (Object.hasOwn(dictionary, key)) {
    return {
      text: key,
      source: "word",
      ...(Object.hasOwn(lemmaMap, key) ? { lemma: lemmaMap[key] } : {}),
      ...dictionary[key],
    };
  }

  return null;
}

let headwords;
// For the "add word" form: StudyJony's learner entries come before the 5,000-word file.
// Subtitle lookup keeps using lookupWord, so lesson behaviour is unchanged.
export function lookupLearnerWord(text) {
  const key = normalize(text);
  if (!Object.hasOwn(phrases, key) && Object.hasOwn(studyJony, key)) {
    return { text: key, source: "studyjony", ...studyJony[key] };
  }
  return lookupWord(text);
}

// Word classes for the notebook table. Saved words do not store them.
export function partsOfSpeech(text) {
  // Anything with two or more words is a phrase, listed in the dictionary or not.
  if (normalize(text).includes(" ")) return ["phrase"];
  return (lookupLearnerWord(text)?.pos ?? []).slice(0, 2);
}

// Prefix suggestions from the built-in dictionary, shortest (usually most basic) first.
export function suggestWords(text, limit = 6) {
  const prefix = normalize(text);
  if (!prefix) return [];
  headwords ??= [...new Set([...Object.keys(phrases), ...Object.keys(studyJony), ...Object.keys(dictionary)])]
    .sort((a, b) => a.length - b.length || a.localeCompare(b));
  const matches = [];
  for (const word of headwords) {
    if (!word.startsWith(prefix)) continue;
    const entry = lookupLearnerWord(word);
    const meaning = entry?.primaryMeaning || entry?.meaning;
    if (meaning) matches.push({ word, meaning });
    if (matches.length === limit) break;
  }
  return matches;
}
