# StreetCase Design

StreetCase follows Spencer's web and app standards (white ground, one sans, one accent, pill buttons, no AI tells). This file records what is specific to StreetCase. Where it is silent, the standards apply.

## Brand

- **Name:** StreetCase, one word, capital S and C, everywhere.
- **Mark:** a red disc with four crosswalk stripes cut out of it (`components/Logo.tsx`, `public/favicon.svg`). No background behind it. The same mark is the assistant's face in the corner.
- **Accent:** `#d7261e`, the favicon's red. Used for the primary button, links, focus, and for people killed walking or biking on the map. Text on white uses `#b11d16` for contrast.
- **Ink:** `#1a1a18`, `#5a574f`, `#6d6b63`. Background pure white.
- **Type:** Geist for everything, Geist Mono only for numbers in tables. Headlines Title Case, tight, 600 weight.

## Signature hero

The real heat map of every US traffic death from 2020 to 2024, drawn from the same data as the product, sits behind the home headline and search. It is not decoration: it is the evidence. No stock photo, no illustration.

## The map

- Basemap: OpenFreeMap Positron, quiet and light, so the crashes carry the color.
- National view: a heat map from a 0.1° grid. It fades out as you zoom in and individual crashes take over.
- Crashes: red dots when someone walking or biking died, near-black dots otherwise. The legend says this in words.
- Every reported crash (Florida, 2014 to 2018): small dots from zoom 13, light red (#ee7d73) when someone was hurt and warm grey (#b9b6ad) when no one was, drawn under the fatal dots so deaths stay on top. The legend adds two lines only in Florida.
- Deadly spots: a ring with the number of deaths inside it, named in plain words in the panel ("Broad St & Lehigh Ave"), never a risk score.

## The panel

Facts first, in a strip of four that never moves: deaths, walking, on bikes and years for a state or place; deaths, walking or biking, fatal crashes and who runs the road for a spot or street. Then the pattern in sentences that name the comparison ("In similar areas nationwide it's 31%"), then who can fix it, then, when a pattern has a matching countermeasure, fixes with a track record, each with its FHWA figure and a source link, then every crash in a fold. One primary action, "Make the brief", plus "Copy link".

In Florida, a spot with no deaths but reported crashes gets the same layout with crash facts (crashes, people hurt, seriously hurt, walking or biking) and patterns compared with "similar parts of Florida". A spot with deaths adds an "Every Reported Crash" section under the fatal crashes.

## The brief

A document, not a web page: letter-sized, printable, black on white, with the map captured as an image. Editable To, From and Ask. "Print or save PDF" and "Copy as email" are the only actions.

## Honesty rules

- Show the years and the source wherever totals appear. The methodology page says how many crashes have no location and are left off the map.
- Never blur observed deaths with modeled risk. StreetCase reports what happened, not a prediction.
- FHWA figures keep their wording ("up to", the crash type, the setting). A crash reduction is never described as a reduction in deaths.
- A pattern is only called a pattern when it clearly exceeds the national baseline for similar (urban or rural) areas and is unlikely to be chance. Spots with too few crashes to tell say so, list plain counts under "What The Reports Say", and get no suggested fix.

## Adopted from sector research

From NYC Vision Zero View, Berkeley TIMS, Smart Growth America's Dangerous by Design and Toole Design's Safer Streets Priority Finder (details in `research/FINDINGS.md`):

- A mostly white map with a quiet basemap, one sans, a place search and a readable legend.
- The brief sits next to the selection, with location, years, deaths, the fix and its FHWA citation.
- Source, years and plotted-versus-counted differences are visible; methods and downloads are one click away.
- URLs keep the selection, so any view can be shared.

## Avoided

- Broad menus, repeated "Learn more" links and analyst abbreviations on the map.
- Rankings that hide the measure. Every ranking says it counts deaths, 2020 to 2024.
- Dense default layers, color-only legends, competing calls to action.

## Ideas rejected

- **A number-led hero** (205,237 in giant red type). Strong, but it reads as a statistic about the nation, not an invitation to look up your own street.
- **A question-led hero** ("Is Your Street Deadly?") with the whole flow in one row. Clear, but it lost the map as the signature image.
- **A risk score or letter grade per street.** It would blur observed deaths with modeled risk, and it invites arguments about the formula instead of the street.
- **A dark map.** Looks dramatic, reads as a dashboard, and fails the white-ground standard.
