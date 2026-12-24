const cache = new Map<string, { forms: string[]; run: string[] }>();
let last = { query: "", q: "", joined: "" };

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
  let known = cache.get(name);
  if (!known) {
    let forms = [""];
    for (const word of plain(name).split(" ")) {
      const ways = SHORT.find((pair) => pair.includes(word)) ?? [word];
      forms = forms.flatMap((f) => ways.map((w) => (f ? `${f} ${w}` : w)));
    }
    known = { forms, run: forms.map((n) => n.replace(/ /g, "")) };
    cache.set(name, known);
  }
  return known;
}

/** How well `query` fits `name`: 0 the whole name, 1 the whole name with other spaces, 2 its start,
 * 3 the start of a later word, 4 inside a word, -1 not at all. */
export function placeMatch(name: string, query: string) {
  // The same query is matched against every place, so it is cleaned up once.
  if (query !== last.query) {
    const q = plain(query);
    last = { query, q, joined: q.replace(/ /g, "") };
  }
  const { q, joined } = last;
  if (!q) return -1;
  const { forms, run } = spellings(name);
  if (forms.includes(q)) return 0;
  if (run.includes(joined)) return 1; // "south lake" for Southlake, "stlouis" for St. Louis
  if (forms.some((n) => n.startsWith(q))) return 2;
  if (forms.some((n) => n.includes(` ${q}`))) return 3;
  if (forms.some((n) => n.includes(q))) return 4;
  // "o fall" for O'Fallon, "mc car" for McCarr
  return run.some((n) => n.startsWith(joined)) ? 3 : -1;
}
