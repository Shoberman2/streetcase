# StreetCase: Lean Plan

Written 2026-12-07, when the first version shipped.

## Leap-of-faith assumptions

**Value.** People who already push for safer streets (local advocates, neighborhood groups, parents near a school) will use a StreetCase brief in a real ask to an official, instead of building their own slides or spreadsheets.

**Growth.** Briefs spread through advocacy groups: one organizer sends a brief, others in the group or in other cities copy the method. No paid acquisition.

The riskiest one is value. A beautiful map that nobody brings to City Hall has failed, however many people view it.

## The MVP and what it tests

The live site is the MVP: national map, deadly spots, plain-language pattern, who owns the road, FHWA fixes, and a printable or emailable one-page brief. Nothing else was built until we know briefs get sent.

## Actionable metrics

Tracked in Vercel Analytics as custom events:

| Event | What it tells us |
| --- | --- |
| `open_brief` | Someone went from looking to preparing an ask |
| `brief_print`, `brief_copy_email` | The brief left the site (the action we care about) |
| `share_link` | A selection was passed to someone else |
| `search`, `select` | People found their own street |
| `assistant_ask` | What people still couldn't find on their own |

Page views and map sessions are vanity metrics here. Count them, don't steer by them.

## Success bars

- At least 3 of the first 10 advocates we talk to send a StreetCase brief to an official within 14 days.
- At least 1 official responds to a brief (reply, meeting, agenda item) within 60 days.
- Of visitors who open a brief, at least 20% print or copy it.

## Pivot checkpoint

After 10 advocate conversations and 60 days live, look at the numbers above.

- **Persevere** if the bars are met: add city injury data where it's open, then population and traffic rates.
- **Pivot (customer segment)** if advocates don't send briefs but journalists or council staff use the map: rebuild the brief for them.
- **Pivot (zoom-in)** if only the deadly-spots list gets used: make the ranked list the product.
- **Pivot (value capture)** if city staff ask for it for their own Safety Action Plans: a version for Safe Streets and Roads for All (SS4A) applicants.

## Next experiments, in order

1. Talk to 10 advocates (local Vision Zero or safe-streets groups, one per city). Watch them make a brief for a street they care about. Note where they stop.
2. Ask each one, two weeks later: did you send it, to whom, what happened.
3. Only then build what they asked for most (likely candidates: injury crashes, a petition or sign-on list, near-miss reports).

## Learned, 2026-12-07

A user checked a residential street in Florida, saw "No Deaths Recorded Here" and pushed back: there had been crashes, and they wanted all crashes, not only deaths. Deaths-only data tells most residential streets they have no problem. This is the first real signal for the "injury crashes" candidate above, so it moved ahead of the advocate interviews as a small pilot: every police-reported Florida crash from 2014 to 2018 (FDOT's public data), shown on the map, in the panel, in the brief and in the assistant.

Measure: in Florida, the share of spot and area views that show crashes but no deaths, and how many of those lead to a brief (`open_brief` from Florida spots). If Florida briefs per view beat other states, find open injury data for the next states (city open-data portals first).
