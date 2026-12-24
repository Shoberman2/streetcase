const cache = new Map<string, string[]>();

function plain(text: string) {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'`\u2018\u2019\u02bb.]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** A place name the ways people type it: "st louis", "saint louis" and "stlouis" for St. Louis. */
function spellings(name: string) {
  let forms = cache.get(name);
  if (!forms) {
    const n = plain(name);
    let short = n;
    let long = n;
    for (const [s, l] of [["st", "saint"], ["ste", "sainte"], ["mt", "mount"], ["spgs", "springs"], ["hts", "heights"]]) {
      short = short.replace(new RegExp(`\\b${l}\\b`, "g"), s);
      long = long.replace(new RegExp(`\\b${s}\\b`, "g"), l);
    }
    forms = [...new Set([n, short, long])];
    cache.set(name, forms);
  }
  return forms;
}

/** How well `query` fits `name`: 0 the whole name, 1 its start, 2 the start of a later word, 3 inside a word, -1 not at all. */
export function placeMatch(name: string, query: string) {
  const q = plain(query);
  if (!q) return -1;
  const forms = spellings(name);
  if (forms.includes(q)) return 0;
  if (forms.some((n) => n.startsWith(q))) return 1;
  if (forms.some((n) => n.includes(` ${q}`))) return 2;
  if (forms.some((n) => n.includes(q))) return 3;
  // "o fallon" and "ofallon", "mc carr" and "mccarr"
  const joined = q.replace(/ /g, "");
  return forms.some((n) => n.replace(/ /g, "").startsWith(joined)) ? 2 : -1;
}
