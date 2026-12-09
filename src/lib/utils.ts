export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

/** "Atlas (Chief of Staff)" -> { first: "Atlas", title: "Chief of Staff" } */
export function splitName(name: string) {
  const match = name.match(/^(.*?)\s*\((.*)\)\s*$/);
  return match ? { first: match[1], title: match[2] } : { first: name, title: "" };
}

/** Letters and digits only, at most two. */
export function initialsOf(text: string) {
  if (text === "You") return text;
  return text.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2).toUpperCase();
}

export function seconds(ms: number) {
  return `${(ms / 1000).toFixed(1)}s`;
}

export function money(usd: number) {
  if (!usd) return "$0";
  return usd < 0.01 ? `$${usd.toFixed(4)}` : `$${usd.toFixed(2)}`;
}

export function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/** Display text without em or en dashes. */
export function plain(text: string) {
  return text
    .replace(/(\d)\s*[\u2013\u2014]\s*(\d)/g, "$1 to $2")
    .replace(/\s+[\u2013\u2014]\s+/g, ", ")
    .replace(/[\u2013\u2014]/g, ", ");
}
