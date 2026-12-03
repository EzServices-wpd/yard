/**
 * Words no build can start from: keyboard mash ("asdf qwer") or placeholders with no object and no purpose
 * ("something cool"). Pure text rules; run-prompt.ts asks only after the engine has declined the words, so a real
 * object, or a purpose noun ("something nice for my plants"), still reaches the learner.
 */
export type Unreadable = "mash" | "vague";

const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"].flatMap((r) => [r, [...r].reverse().join("")]);
// 5+ keys in a row on one keyboard row is mash ("qwerty", "asdfgh"); 4 only when it is the whole word ("asdf", "hjkl").
// No vowel counts only from 5 letters and never on a plural: "DVDs", "DSLR", "HDTV" and "SSDs" are things people store.
const rowRun = (w: string, n: number) => ROWS.some((r) => { for (let i = 0; i + n <= w.length; i++) if (r.includes(w.slice(i, i + n))) return true; return false; });
const mashWord = (w: string) =>
  (w.length >= 5 && rowRun(w, 5)) || (w.length >= 4 && ROWS.some((r) => r.includes(w))) || /(.)\1{3,}/.test(w) || (w.length >= 5 && !/[aeiouy]/.test(w) && !w.endsWith("s"));

// Words that name nothing: articles, "me/my", size words, and placeholders.
const FILLER = new Set("a an the some any one me my i we you it for to of in on at with and or that this please can could would make build want need like wide tall high deep long thick inch inches ft foot feet by x cm mm something anything stuff thing things whatever somewhere cool nice neat awesome great good fun cute pretty simple basic idea ideas project item object".split(" "));

export function unreadablePrompt(prompt: string): Unreadable | null {
  const words = prompt.toLowerCase().match(/[a-z]+/g) ?? [];
  if (!words.length || words.some((w) => !FILLER.has(w) && !mashWord(w))) return null;
  return words.some(mashWord) ? "mash" : "vague";
}

export const UNREADABLE_NOTE: Record<Unreadable, string> = {
  mash: "Yard can't read that as something to build. Name the thing, like \u201cbookcase\u201d or \u201ctoy chest\u201d.",
  vague: "That's too open for Yard to pick a build. Name the thing, like \u201cbookcase 36 wide\u201d or \u201ctoy chest\u201d.",
};
