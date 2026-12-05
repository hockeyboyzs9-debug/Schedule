# Franchise Rescue — Decisions (owner-approved, 2026-12-05)

Agreed with the owner in a grilling session after reading `HANDOFF_V1.1.md`. **These override the handoff
where they conflict.** Each conflict with the handoff is listed so nobody "fixes" it back.
Status vocabulary (from the handoff): not started · implemented · tested · calibrated · blocked.

## Product
| ID | Decision | Conflict with handoff? |
|---|---|---|
| D01 | **Personal game** for the owner only. No store release, no monetization. | Handoff assumed eventual release. Release/licensing gates (§C8, rights clearance) are **out of scope** while personal. |
| D02 | **Real NHL/AHL player names built in** (personal use only). Must never be published or shared publicly without NHLPA + NHL licenses. | Handoff: fictional until rights cleared. Owner accepts personal-use-only. |
| D03 | **Real players, fictional staff**: coaches, GMs, scouts and owners are generated people. Media never invents allegations about real players (handoff §K kept). | — |
| D04 | **Runs as a Claude artifact** (web app, iPhone-app feel) for now, so Claude can keep updating it. Native iOS later is possible, not planned. | Handoff left the framework open. |
| D05 | **Code lives in this repo** under `franchise-rescue/` (own CLAUDE.md, rules, docs). | Handoff assumed its own repo. |
| D06 | Career starts at **preseason 2026-27** (opening-night rosters and contracts, 84-game schedule). | — |
| D07 | **Roster data built by Claude** from public sources: current rosters, stats, contracts; ratings computed from stats with a documented formula; owner reviews/edits in the pre-career editor. Estimates labelled as such. | Handoff wanted licensed data. |
| D08 | **Look:** dark sports-broadcast style, team colors as accents, iPhone-first. | — |
| D09 | **Ratings:** 1–99 overall + ~15 attributes; exact current ratings; potential = uncertain scout estimate (handoff kept). | — |

## Simulation
| ID | Decision | Conflict? |
|---|---|---|
| S01 | **Focus on a great NHL engine**: event-driven play-by-play (handoff §F) for every NHL game. | — |
| S02 | **AHL games are simulated lightly in the background** — enough for player stats and development, no play-by-play engine work. AHL *management* (rosters, call-ups, assignments, eligibility) still exists. | Handoff: AHL simulated with full engine. Owner chose light. |
| S03 | **Game view:** instant result + box score by default; optional fast text play-by-play with live score/clock and shot map, skippable. No mandatory animation. | — |
| S04 | **Sim speed target:** full season (all NHL detailed + AHL light) ≤ ~2 minutes on the owner's iPhone; a single day near-instant. | Handoff target season < 90 s (provisional). |
| S05 | **History kept forever:** player season + career stats (goals, assists, points and all other modeled stats), team season records, standings, award winners, records, drafts, trades, transactions. **Not** kept: per-game box scores and play-by-play after the season ends (play-by-play for the current season only; old games show just the score). | Handoff: keep all modeled history incl. events. **Owner-approved reduction.** |
| S06 | **Rules: flag, don't block.** Unverified rules use the best-known version, marked "unverified" in Help/Rules; replaced as each is verified from primary documents. Never disable cap rules for difficulty. | Handoff: unknown rules block release. |
| S07 | **Trade difficulty is chosen when starting**: a required pick on the career-setup screen (Forgiving / Realistic / Hard, Forgiving pre-selected), offered again on each new season's preseason screen, and changeable any time in Settings. Never changes legality or cap rules. | Handoff: adjustable difficulty (kept). |

## Saves
| ID | Decision |
|---|---|
| V01 | Saves on the iPhone (IndexedDB inside the artifact) **plus automatic backup** to the owner's private Claude storage (`db`, `data/users/<id>/…`, compressed chunks ≤ 256 KiB) after each committed save; auto-restore if the phone copy is lost. |

## Build order (each step stays playable)
1. **One full NHL season:** pick team, lines, sim games (event engine, box scores), standings, playoffs.
2. **Contracts/cap + trades** (needed to reach season 2): CBA ledger, re-signing, free agency, trade AI, Trade Finder.
3. **Draft, scouting, development.**
4. **Staff, owner, firing, media** (incl. delegation).
5. **Business** (tickets, sponsors, facilities).
All four post-season systems are wanted (owner: "all of the above").

## Process
- **Lean paperwork:** this file (requirements + decisions), `RULES_REGISTER.md` (needed for the CBA), `KNOWN_ISSUES.md`, `CHANGELOG.md`. Tests still reported honestly (commands, counts, failures; never claim untested).
- Keep the handoff's engineering invariants (§D): commands not screen state, deterministic seeded RNG streams, integer money, previews don't consume RNG, atomic multi-team trades, no omniscient AI.

## Still open (ask when reached)
- Network: gathering roster/contract data needs hosts added to the cloud environment (e.g. `api-web.nhle.com`, a contracts source). Check each source's terms first.
- Which contracts source (PuckPedia / CapWages / other) and whether its terms allow personal-use collection.
- Calibration data source for league-wide scoring/shot rates.
- CBA 2025 MOU: confirm ratification and exact terms (84 games, max terms 7/6 years reported, LTIR, playoff cap) from primary documents before marking verified.
