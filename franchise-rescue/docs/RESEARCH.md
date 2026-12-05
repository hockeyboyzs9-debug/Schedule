# Research notes (2026-12-05)

## CBA / rules
- NHL–NHLPA MOU (June 27, 2025): 4-year extension effective 2026-27 through 2030; **84-game regular season**;
  max contract terms reported to drop to 7 (re-sign) / 6 (other); end of deferred-salary contracts; new playoff salary
  cap system; LTIR changes; full-time emergency goalies. Search results did not confirm ratification — verify.
  Sources: [NHL.com (Devils)](https://www.nhl.com/devils/news/nhl-nhlpa-reach-cba-extension-agreement-blog-6-27-25),
  [TSN](https://www.tsn.ca/nhl/84-game-season-among-changes-coming-to-nhl-as-part-of-new-cba-1.2328075),
  [Inquirer](https://www.inquirer.com/flyers/nhl-new-cba-2030-84-games-ltir-shorter-contracts-olympics-20250715.html),
  [NHL.com ratification](https://www.nhl.com/news/nhl-nhlpa-ratify-collective-bargaining-agreement),
  MOU PDF (from handoff): https://cdn.nhlpa.com/img/assets/file/NHLPA-NHL-MOU-June-27-2025.pdf
- 2026-27 payroll range (handoff, NHLPA): ceiling $104M, floor $76.9M — re-verify.

## Licensing (context; owner chose personal use with real names)
- Player names/likeness: NHLPA group licensing, now the "NHLPA Player Collective" (June 2026). Team names/logos: NHL, separately.
  No public indie pricing found. [NHLPA licensing](https://www.nhlpa.com/licensing-opportunities),
  [Player Collective](https://www.nhlpa.com/news/nhlpa-restructures-and-rebrands-its-commercial-business-unit-as-the-nhlpa-player-collective-to)
- Hockey Legacy Manager ships scrambled names; real names come from community roster files.
  [Hockey Writers review](https://thehockeywriters.com/hockey-legacy-manager-25-review/)

## Data
- MoneyPuck data terms: not found via search — check moneypuck.com directly before using.
- PuckPedia has an API with personal/commercial keys: https://puckpedia.com/developers/keys?use=commercial

## Claude artifact capability probe (artifact emulator, 2026-12-05)
localStorage ok · IndexedDB 20 MB write/read ok · storage quota ~10 GB (emulator Chromium) · `storage.persist()` false ·
blob and file Web Workers ok · WebAssembly ok · CompressionStream ok · Claude `db` available.
Not verified on a real iPhone: Safari may evict iframe storage after inactivity → automatic cloud backup (DECISIONS V01).
Claude `db` limits: 25,000 docs per artifact, 256 KiB per doc.
