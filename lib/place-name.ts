const cache = new Map<string, string[]>();

function plain(text: string) {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'`\u2018\u2019\u02bb.]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const SHORT = [["st", "saint"], ["ste", "sainte"], ["mt", "mount"], ["spgs", "springs"], ["hts", "heights"]];

/** A place name every way people type it: "mt holly springs", "mount holly springs" and so on for Mt Holly Spgs. */
function spellings(name: string) {
  let forms = cache.get(name);
  if (!forms) {
    forms = [""];
    for (const word of plain(name).split(" ")) {
      const ways = SHORT.find((pair) => pair.includes(word)) ?? [word];
      forms = forms.flatMap((f) => ways.map((w) => (f ? `${f} ${w}` : w)));
    }
    cache.set(name, forms);
  }
  return forms;
}

/** How well `query` fits `name`: 0 the whole name, 1 its start, 2 the start of a later word, 3 inside a word, -1 not at all. */
export function placeMatch(name: string, query: string) {
  const q = plain(query);
  if (!q) return -1;
  const forms = spellings(name);
  // "south lake" for Southlake, "stlouis" for St. Louis
  const joined = q.replace(/ /g, "");
  const run = forms.map((n) => n.replace(/ /g, ""));
  if (forms.includes(q) || run.includes(joined)) return 0;
  if (forms.some((n) => n.startsWith(q))) return 1;
  if (forms.some((n) => n.includes(` ${q}`))) return 2;
  if (forms.some((n) => n.includes(q))) return 3;
  // "o fall" for O'Fallon, "mc car" for McCarr
  return run.some((n) => n.startsWith(joined)) ? 2 : -1;
}
