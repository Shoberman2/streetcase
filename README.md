# StreetCase

Every traffic death in the United States from 2020 to 2024, on one map, with the case for fixing each deadly street written for you.

Pick a state, a city or a corner. StreetCase shows who died there, the pattern behind the crashes compared with similar places nationwide, which government owns the road, and the FHWA Proven Safety Countermeasures that fit that pattern. One click turns it into a one-page brief you can print, save as a PDF or paste into an email to the people who can change the street.

## What's in the data

| | |
| --- | --- |
| Source | NHTSA Fatality Analysis Reporting System (FARS), national CSV files |
| Years | 2020 to 2024 |
| Deaths | 205,237 in 189,208 fatal crashes (each year matches NHTSA's published totals) |
| Deadly spots | 3,390 places where 3 or more fatal crashes fell within 200 meters |
| Places | 14,614 cities and counties |
| Without a location | 805 crashes (0.43%), counted in totals but not on the map |

FARS covers deaths only. Injury crashes, near misses and population or traffic rates are not in this version. See [/methodology](app/methodology/page.tsx) for exactly how each number is made.

## How it works

`pipeline/build.py` is one standard-library Python script. It reads the FARS accident, person, vehicle and pedestrian-type files and writes everything the site needs to `public/data`:

- `national.json`: totals, yearly counts, urban and rural baselines, the 50 deadliest spots
- `states/XX.json`: every fatal crash in the state as compact columns, plus its spots and places
- `places.json`, `grid.json`, `spots.json`: search index, national heat map, spot index
- `spots.csv`, `places.csv`: the same rankings for spreadsheets

Deadly spots are found by greedy fixed-radius clustering (200 m, at least 3 fatal crashes). Street names are cleaned up so `SR-611`, `Broad St` and `N Broad St` count as one street. Road ownership comes from FARS `RD_OWNERNAME`.

In the browser, `lib/analyze.ts` compares a selection with the national urban or rural baseline and only calls something a pattern when it is clearly above that baseline. Each pattern maps to an ordered list of FHWA countermeasures (`lib/countermeasures.ts`, every figure quoted from an FHWA fact sheet in `research/`).

The assistant (`app/api/chat/route.ts`) answers questions with tools that run the same analysis on the same files, so every number it gives comes from the data.

## Run it

```bash
npm install
scripts/fetch-fars.sh 2020 2024   # downloads about 160 MB of FARS files into ../rawdata
npm run data                       # rebuilds public/data (about a minute)
npm run dev
```

The built data is committed, so `npm run data` is only needed after changing the pipeline or adding a year.

The assistant uses the [Vercel AI Gateway](https://vercel.com/docs/ai-gateway), with `openai/gpt-5-mini` by default (available on the gateway's free tier). Set `ASSISTANT_MODEL` to any gateway model id to change it. Locally, run `vercel env pull` in a linked project, or set `AI_GATEWAY_API_KEY`. Without either, the rest of the site works and the assistant shows an error.

## Stack

Next.js 16 (App Router, Cache Components), React 19, MapLibre GL 6 with OpenFreeMap tiles, AI SDK 7, Vercel Analytics.

## License

Code: MIT. Data files in `public/data`: CC0, like the federal data they come from. Countermeasure figures are quoted from FHWA with links to the source.
