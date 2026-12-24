# StreetCase

Explore fatal crashes in the United States from 2020 to 2024 and make the case for a safer street. National totals include 805 crashes without a mappable location.

Pick a state, a city or a corner. StreetCase shows how many people died there, the pattern behind the crashes compared with similar places nationwide, which government owns the road, and the FHWA Proven Safety Countermeasures that fit that pattern. One click turns it into a brief you can print, save as a PDF or paste into an email to the people who can change the street.

## What's in the data

| | |
| --- | --- |
| Source | NHTSA Fatality Analysis Reporting System (FARS), national CSV files |
| Years | 2020 to 2024 |
| Deaths | 205,237 in 189,208 fatal crashes (each year matches NHTSA's published totals) |
| Deadly spots | 3,390 places where 3 or more fatal crashes fell within 200 meters |
| Places | 14,551 cities and counties |
| Without a location | 805 crashes (0.43%), counted in totals but not on the map |

FARS covers deaths only. For Florida, StreetCase also has every police-reported crash, including injury crashes and crashes where no one was hurt:

| | |
| --- | --- |
| Source | Florida Department of Transportation, State Safety Office ([SSOGIS FeatureServer](https://gis.fdot.gov/arcgis/rest/services/sso/ssogis/FeatureServer)), crash reports collected by FLHSMV |
| Years | 2014 to 2018, the newest years Florida publishes in full (newer records are limited to government agencies) |
| Crashes | 2,073,194, stored in 4,513 cells of 0.05 degrees under `public/data/crashes/FL` |

Near misses and population or traffic rates are not in this version. See [/methodology](app/methodology/page.tsx) for exactly how each number is made.

## How it works

`pipeline/build.py` is one standard-library Python script. It reads the FARS accident, person, vehicle and pedestrian-type files and writes everything the site needs to `public/data`:

- `national.json`: totals, yearly counts, urban and rural baselines, the 50 deadliest spots
- `states/XX.json`: every fatal crash in the state as compact columns, plus its spots and places
- `places.json`, `grid.json`, `spots.json`: search index, national heat map, spot index
- `spots.csv`, `places.csv`: the same rankings for spreadsheets

Deadly spots are found by greedy fixed-radius clustering (200 m, at least 3 fatal crashes). Street names are cleaned up so `SR-611`, `Broad St` and `N Broad St` count as one street. Town and county names are matched the same way, so Saint Louis and St. Louis share one page, and links to the old spelling still open it. Road ownership comes from FARS `RD_OWNERNAME`.

In the browser, `lib/analyze.ts` compares a selection with the national baseline for its mix of urban and rural crashes and only calls something a pattern when it is clearly above that baseline and unlikely to be chance (`lib/chance.ts`: at least 5 crashes, at least 20% above the baseline, and an exact binomial test corrected for the number of factors checked). Most deadly spots have three or four fatal crashes, too few to tell, so they get plain counts and no suggested fix. Most patterns map to an ordered list of FHWA countermeasures (`lib/countermeasures.ts`, every figure quoted from an FHWA fact sheet in `research/`).

`pipeline/fetch_fdot.py` pages through FDOT's crash layers (one per year) and saves them as gzipped NDJSON; `pipeline/build_crashes.py` turns them into the Florida cell files. `lib/crashes.ts` loads the cells around a point and compares the crashes there with Florida's baseline for the same mix of urban and rural crashes, using the same pattern rules and FHWA fixes as the death data.

The assistant (`app/api/chat/route.ts`) answers questions with tools that run the same analysis on the same files, so every number it gives comes from the data. `lib/chat-limits.ts` caps the size of a request and how often one visitor can ask. Spending is capped by a daily AI Gateway budget on the Vercel project, which every server shares:

```bash
vercel ai-gateway budgets set project streetcase --limit 1 --refresh-period daily
```

When the budget runs out, the assistant says so and the rest of the site keeps working.

## Run it

```bash
npm install
scripts/fetch-fars.sh 2020 2024   # downloads about 160 MB of FARS files into ../rawdata
npm run data                       # rebuilds public/data (about a minute)
npm run data:crashes               # optional: downloads about 100 MB of Florida crashes and rebuilds public/data/crashes/FL
npm run dev
```

The built data is committed, so `npm run data` is only needed after changing the pipeline or adding a year.

The assistant uses the [Vercel AI Gateway](https://vercel.com/docs/ai-gateway), with `openai/gpt-5-mini` by default (available on the gateway's free tier). Set `ASSISTANT_MODEL` to any gateway model id to change it. Locally, run `vercel env pull` in a linked project, or set `AI_GATEWAY_API_KEY`. Without either, the rest of the site works and the assistant shows an error.

## Test it

```bash
npm test
```

The tests check the pattern rule against random groups drawn from the real crash records, so a change that starts finding patterns in chance fails. GitHub runs them on every pull request.

## Stack

Next.js 16 (App Router, Cache Components), React 19, MapLibre GL 6 with OpenFreeMap tiles, AI SDK 7, Vercel Analytics.

## License

Code: MIT. Data files in `public/data`: CC0, like the federal data they come from, except `public/data/crashes/FL`, which is derived from FDOT's public crash data (provided as is, with no warranty; credit FDOT and FLHSMV). Countermeasure figures are quoted from FHWA with links to the source.
