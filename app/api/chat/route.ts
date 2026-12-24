import { createUIMessageStreamResponse, isStepCount, streamText, tool, toUIMessageStream } from "ai";
import { z } from "zod";
import { crashDate, crashSentence, summarize, type Summary } from "@/lib/analyze";
import { fewNote, tooFewToTell } from "@/lib/chance";
import { checkChat, createLimiter, errorForVisitor, readLimited, visitorKey } from "@/lib/chat-limits";
import { toModelMessages } from "@/lib/chat-messages";
import { anyCrashDate, anyCrashSentence, crashesAround, hasAllCrashes, summarizeCrashes } from "@/lib/crashes";
import { placeMatch } from "@/lib/place-name";
import { cityNameOf, crashPointFor, fromParams, resolve, toParams, type Resolved } from "@/lib/selection";
import { getCrashCell, getCrashMeta, getNational, getPlaces, getState } from "@/lib/server-data";
import type { National, StateData } from "@/lib/types";

export const maxDuration = 60;

// Any AI Gateway model id. The default is available on the gateway's free tier.
const MODEL = process.env.ASSISTANT_MODEL || "openai/gpt-5-mini";

// Per server: 20 questions per visitor and 300 in all, every 10 minutes. Vercel can run several servers,
// so the limit on spending is the daily AI Gateway budget set on the Vercel project (see README).
const limiter = createLimiter();

/** Patterns and fixes for the model, or the reason there are none. */
function findings(s: Pick<Summary, "crashes" | "patterns" | "facts" | "fixes">, max: number) {
  return {
    patterns: s.patterns.slice(0, max).map((p) => p.sentence),
    ...(tooFewToTell(s) ? { noPatternBecause: fewNote(s.crashes) } : {}),
    ...(s.facts.length ? { countsThatAreNotPatterns: s.facts.map((p) => p.sentence) } : {}),
    fixes: s.fixes.map((f) => ({ name: f.cm.name, whatItIs: f.cm.plain, fhwaFigure: f.cm.figure, source: f.cm.url })),
  };
}

// Parentheses are escaped so a street like "Westheimer Rd (FM 1093)" stays one markdown link.
const link = (qs: string) => `/map?${qs.replace(/\(/g, "%28").replace(/\)/g, "%29")}`;

function report(r: Resolved, nat: National) {
  const s = r.summary;
  return {
    name: r.title,
    where: r.where,
    years: `${nat.years[0]} to ${nat.years[nat.years.length - 1]}`,
    deaths: s.deaths,
    fatalCrashes: s.crashes,
    walkingDeaths: s.ped,
    walkingShareOfDeaths: s.deaths ? `${Math.round((100 * s.ped) / s.deaths)}%` : "0%",
    bikeDeaths: s.bike,
    motorcyclistDeaths: s.moto,
    deathsByYear: s.byYear,
    ...findings(s, 6),
    whoRunsTheRoad: s.owner?.sentence ?? "Not clear from the crash reports.",
    mapLink: link(toParams(r.sel)),
    briefLink: `/brief?${toParams(r.sel)}`,
  };
}

function crashesOf(s: Summary) {
  return s.list.slice(0, 15).map((c) => {
    const t = crashSentence(c);
    return `${crashDate(c)}: ${t.killed.toLowerCase()}${t.extras.length ? ` (${t.extras.join(", ")})` : ""}${c.street ? ` on ${c.street}${c.cross ? ` at ${c.cross}` : ""}` : ""}`;
  });
}

/** Every police-reported crash near a spot or point, for states that publish them (Florida). */
async function everyReportedCrash(r: Resolved) {
  const abbr = r.data.state.abbr;
  const pt = crashPointFor(r);
  if (!pt || !hasAllCrashes(abbr)) return {};
  try {
    const meta = await getCrashMeta(abbr);
    const list = await crashesAround(meta, (k) => getCrashCell(abbr, k), pt.lat, pt.lon, pt.radius);
    const a = summarizeCrashes(list, meta, cityNameOf(r));
    return {
      everyReportedCrash: {
        source: "Florida Department of Transportation crash data, from police crash reports. Includes crashes where people were hurt and where no one was hurt.",
        years: a.years,
        radiusMeters: pt.radius,
        crashes: a.crashes,
        crashesWithSomeoneHurt: a.injuryCrashes,
        peopleHurt: a.injured,
        peopleSeriouslyHurt: a.serious,
        peopleKilled: a.killed,
        crashesInvolvingSomeoneWalking: a.pedCrashes,
        crashesInvolvingSomeoneOnABike: a.bikeCrashes,
        crashesByYear: a.byYear,
        county: a.county,
        busiestStreets: a.streets.map((x) => ({ street: x.name, crashes: x.crashes, peopleHurt: x.injured })),
        ...findings(a, 5),
        whoRunsTheRoad: a.owner?.sentence ?? "Different agencies run these roads.",
        mostSeriousCrashes: a.list.slice(0, 12).map((c) => {
          const t = anyCrashSentence(c);
          return `${anyCrashDate(c)}: ${t.severity.toLowerCase()}${t.detail ? `, ${t.detail}` : ""}${t.extras.length ? ` (${t.extras.join(", ")})` : ""}${t.where ? ` on ${t.where}` : ""}`;
        }),
      },
    };
  } catch {
    return { everyReportedCrash: { error: "Florida's full crash records did not load." } };
  }
}

async function contextLine(search: string, nat: National) {
  try {
    const sel = fromParams(new URLSearchParams(search));
    if (sel.kind === "us") return "The person is looking at the national map.";
    const d = await getState(sel.state);
    if (sel.kind === "state") return `The person is looking at ${d.state.name} (state code ${d.state.abbr}).`;
    const r = resolve(sel, d, nat);
    if (!r) return "";
    const id = sel.kind === "spot" ? ` spotId=${sel.spotId}` : sel.kind === "place" ? ` placeId=${sel.placeId}` : sel.kind === "street" ? ` placeId=${sel.placeId} street="${sel.street}"` : ` lat=${sel.lat} lon=${sel.lon} radiusMeters=${sel.r} state=${sel.state}`;
    return `The person is looking at "${r.title}" in ${r.where} (${sel.kind}${id}). Use the tools to get its numbers${sel.kind === "near" ? ", with the same radius so they match the screen" : ""}.`;
  } catch {
    return "";
  }
}

export async function POST(req: Request) {
  if (!limiter.allow(visitorKey(req.headers.get("x-forwarded-for")))) {
    return new Response("Too many questions. Try again in a few minutes.", { status: 429 });
  }
  const raw = await readLimited(req).catch(() => ""); // the visitor hung up halfway
  if (raw === null) return new Response("Message too long.", { status: 413 });
  const chat = checkChat(raw);
  if (!chat.ok) return new Response(chat.message, { status: chat.status });
  const messages = await toModelMessages(chat.messages);
  if (!messages) return new Response("The question could not be read.", { status: 400 });

  const nat = await getNational();
  const where = await contextLine(chat.search, nat);

  const result = streamText({
    model: MODEL,
    reasoning: "low",
    maxOutputTokens: 2400,
    stopWhen: isStepCount(6),
    instructions: `You are the StreetCase assistant. StreetCase maps US fatal crashes with known locations from ${nat.years[0]} to ${nat.years[nat.years.length - 1]} using NHTSA's Fatality Analysis Reporting System (FARS), finds the deadliest spots and streets, and helps residents send their officials a printable brief.

Rules:
- Get every number from a tool. Never state a figure, street, ranking or trend that is not in a tool result. If the tools don't have it, say so plainly.
- FARS covers deaths only. It has no injuries, no near misses and no names of people killed. Never speculate about fault or about who the victims were.
- Florida also has every police-reported crash, including injuries and crashes where no one was hurt, from 2014 to 2018 (the newest years the state publishes). In Florida, spotReport and areaReport return it as everyReportedCrash. Use it for questions about crashes or injuries, and always name its years, which differ from the death data. If no one was killed but everyReportedCrash has crashes, lead with those crashes. Other states have deaths only so far.
- Only what is listed under patterns is a pattern. If patterns is empty, say so. When noPatternBecause is there, give that reason in plain words. You may mention countsThatAreNotPatterns as counts, but never call them a pattern, a cause or a reason for a fix.
- Fixes: only recommend the FHWA fixes returned by tools. If fixes is empty, don't suggest a specific one. Say the crash records alone don't point to a fix, and suggest asking whoever runs the road for a safety review of the spot. Quote each fhwaFigure exactly, keeping "Up to" and the crash type, and say the figures come from studies at other sites, not a promise for this one. A crash reduction is not a reduction in deaths.
- Write plainly, like a knowledgeable neighbor. Short sentences. No jargon, no exclamation marks. Never use em dashes or en dashes: write "2020 to 2024", and use commas or periods instead of dashes. Keep answers under 140 words unless asked for more.
- Give shares as percentages next to the national figure, in the form "N% of those killed were walking, against M% in similar areas", with both numbers from the tool.
- Link to places with the relative markdown links from tool results, written as [words](/path), for example [Broad St & Lehigh Ave](/map?spot=PA-1). Never show a bare path. When someone wants to act, end with the brief link, for example [Make the brief](/brief?spot=PA-1).
- When someone asks about a place by name, look it up with findPlaces before asking which one they mean. Only ask if the results are genuinely ambiguous.
- For "what would fix it" questions about a spot or street, use the fixes from that spot's or street's report, not the city's.
- Population rates are not in the data, so don't compare places per person. You can compare counts and say bigger places have more deaths.
- If the question is unrelated to traffic safety or StreetCase, briefly say what you can help with.
${where}`,
    messages,
    tools: {
      findPlaces: tool({
        description: "Find cities, counties or states by name. Returns ids to use with the other tools.",
        inputSchema: z.object({ query: z.string().min(2).max(80), state: z.string().length(2).optional().describe("Two-letter state code to narrow the search") }),
        execute: async ({ query, state }) => {
          const q = query.toLowerCase().trim();
          const st = state?.toUpperCase();
          const states = nat.states.filter((s) => s.name.toLowerCase() === q || s.abbr.toLowerCase() === q).map((s) => ({ kind: "state", state: s.abbr, name: s.name, deaths: s.deaths, mapLink: link(`state=${s.abbr}`) }));
          const places = (await getPlaces())
            .filter((p) => (!st || p.state === st) && placeMatch(p.name, q) >= 0)
            .sort((a, b) => Number(placeMatch(b.name, q) === 0) - Number(placeMatch(a.name, q) === 0) || b.deaths - a.deaths)
            .slice(0, 6)
            .map((p) => ({ kind: p.kind, placeId: p.id, name: p.name, state: p.state, deaths: p.deaths, walkingDeaths: p.ped, mapLink: link(`place=${p.id}`) }));
          return { states, places };
        },
      }),
      placeReport: tool({
        description: "Deaths, patterns, deadliest streets and deadliest spots for one city or county.",
        inputSchema: z.object({ placeId: z.string().max(120) }),
        execute: async ({ placeId }) => {
          const d = await getState(placeId.split("-")[0].toUpperCase());
          const r = resolve({ kind: "place", state: d.state.abbr, placeId }, d, nat);
          if (!r || !r.place) return { error: "No place with that id. Use findPlaces first." };
          const p = r.place;
          return {
            ...report(r, nat),
            deadliestStreets: p.streets.filter((x) => !x.highway).slice(0, 8).map((x) => ({ street: x.name, deaths: x.deaths, walkingDeaths: x.ped, mapLink: link(`place=${p.id}&street=${encodeURIComponent(x.name)}`) })),
            deadliestHighways: p.streets.filter((x) => x.highway).slice(0, 3).map((x) => ({ road: x.name, deaths: x.deaths })),
            deadliestSpots: d.spots.filter((s) => s.place === p.name).slice(0, 6).map((s) => ({ spot: s.name, spotId: s.id, deaths: s.deaths, walkingDeaths: s.ped, mapLink: link(`spot=${s.id}`) })),
            note: "Street totals cover the whole street within the place; long streets collect more.",
          };
        },
      }),
      spotReport: tool({
        description: "Full detail for one deadly spot (intersection or short stretch): every crash, the pattern, who runs the road and fitting fixes.",
        inputSchema: z.object({ spotId: z.string().max(20) }),
        execute: async ({ spotId }) => {
          const d = await getState(spotId.split("-")[0].toUpperCase());
          const r = resolve({ kind: "spot", state: d.state.abbr, spotId }, d, nat);
          if (!r) return { error: "No spot with that id." };
          return { ...report(r, nat), rankInState: r.spot?.rank, rankInUS: r.spot?.usRank, crashes: crashesOf(r.summary), ...(await everyReportedCrash(r)) };
        },
      }),
      streetReport: tool({
        description: "Detail for one street within a city or county: deaths, pattern, who runs it and fixes. Use the street name exactly as placeReport returned it.",
        inputSchema: z.object({ placeId: z.string().max(120), street: z.string().max(120) }),
        execute: async ({ placeId, street }) => {
          const d = await getState(placeId.split("-")[0].toUpperCase());
          const r = resolve({ kind: "street", state: d.state.abbr, placeId, street }, d, nat);
          if (!r) return { error: "That street is not in the place's list. Use placeReport to see street names." };
          return { ...report(r, nat), crashes: crashesOf(r.summary) };
        },
      }),
      areaReport: tool({
        description: "Deaths within a radius of a point (latitude, longitude), for 'near me' or a specific location the person is looking at. In Florida it also returns every reported crash, including injuries.",
        inputSchema: z.object({ lat: z.number().min(17).max(72), lon: z.number().min(-180).max(-60), radiusMeters: z.number().min(50).max(800).default(250), state: z.string().length(2) }),
        execute: async ({ lat, lon, radiusMeters, state }) => {
          const d = await getState(state.toUpperCase());
          const r = resolve({ kind: "near", state: d.state.abbr, lat, lon, r: radiusMeters }, d, nat);
          if (!r) return { error: "Nothing found." };
          return { ...report(r, nat), crashes: crashesOf(r.summary), ...(await everyReportedCrash(r)) };
        },
      }),
      stateReport: tool({
        description: "Totals for a state, its cities with the most deaths and its deadliest spots.",
        inputSchema: z.object({ state: z.string().length(2) }),
        execute: async ({ state }) => {
          const d: StateData = await getState(state.toUpperCase());
          const idx = d.cols.k.map((_, i) => i);
          const s = summarize(d, idx, nat);
          return {
            state: d.state.name,
            deaths: d.state.deaths,
            walkingDeaths: d.state.ped,
            bikeDeaths: d.state.bike,
            deathsByYear: d.state.byYear,
            patterns: s.patterns.slice(0, 4).map((p) => p.sentence),
            citiesWithMostDeaths: d.places.filter((p) => p.kind === "city").sort((a, b) => b.deaths - a.deaths).slice(0, 8).map((p) => ({ city: p.name, placeId: p.id, deaths: p.deaths, mapLink: link(`place=${p.id}`) })),
            deadliestSpots: d.spots.filter((p) => !p.highway).slice(0, 6).map((p) => ({ spot: p.name, place: p.place, spotId: p.id, deaths: p.deaths, mapLink: link(`spot=${p.id}`) })),
            mapLink: link(`state=${d.state.abbr}`),
          };
        },
      }),
      nationalOverview: tool({
        description: "US totals by year, the states with the most deaths and the deadliest spots nationwide.",
        inputSchema: z.object({}),
        execute: async () => ({
          years: nat.years,
          deaths: nat.all.deaths,
          walkingDeaths: nat.all.pedDeaths,
          bikeDeaths: nat.all.bikeDeaths,
          byYear: nat.byYear,
          statesWithMostDeaths: [...nat.states].sort((a, b) => b.deaths - a.deaths).slice(0, 8).map((s) => ({ state: s.name, deaths: s.deaths, mapLink: link(`state=${s.abbr}`) })),
          deadliestCityStreetSpots: nat.topSpots.filter((s) => !s.highway).slice(0, 8).map((s) => ({ spot: s.name, place: `${s.place}, ${s.state}`, deaths: s.deaths, mapLink: link(`spot=${s.id}`) })),
          spotsWithThreeOrMoreFatalCrashes: nat.spotCount,
        }),
      }),
    },
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      onError: (error) => {
        console.error("assistant", error);
        return errorForVisitor(error);
      },
      redactToolErrors: false,
    }),
  });
}
