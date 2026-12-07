# Maple Hosting Index

Find Canadian web names that share a public address or network. Compare two sites, follow their neighbours and check what changed in saved DNS answers.

Open https://coolcode.ca/maplehosting/

<!-- coolcode:guide -->
Type your own public domain and choose Check now. Pick a saved neighbour to compare addresses, or follow its network. Try Iqaluit and the University of Toronto without a live lookup. A match cannot establish ownership or where data is stored.
<!-- /coolcode:guide -->

## Sources and interpretation

The ranked group takes the first configured number of .ca names in the dated Tranco top 100,000. The expanded sample starts with 350 ranked names and additional editorial groups. Earlier captures contain 100 ranked names only. A name in several groups counts once in the full sample. Additional names get a global rank only when present in that downloaded prefix. Some selected names include a subdomain. A .ca suffix cannot establish Canadian ownership. This convenience sample cannot measure all Canadian websites.

A and AAAA answers come from Google DNS-over-HTTPS with EDNS client subnet disabled. Every returned public IP is associated with RIPE RIS origin-AS data and RIPEstat DB-IP Country Lite country estimates. Missing answers and unknown geography stay visible.

A DNS answer is not proof of where the browser ultimately loads a website. Redirects, CDNs, anycast, resolver location and dynamic answers can all change the observation. IP geography is not evidence of data residency.

Provider groups are labelled by origin ASN and published network holder. A known CDN-capable network does not prove that a particular domain uses its CDN service. Country/provider counts use distinct domains and can overlap.

## Explore and compare

Start at [the Iqaluit comparison](https://coolcode.ca/maplehosting/examples/iqaluit-toronto/) for a dated example. The three example articles use the December 4, 2026 archive at 19:43 UTC. Their main links pin that capture so the evidence survives monthly changes. The home comparison starts with the latest capture and uses its entire sample independently of the list filters. Its share link pins both names and the capture.

Each dot marks a returned address. Neighbour counts exclude the selected name and count each other name once per level. The same name can match an exact public address, an identical routed prefix and an origin network number. Missing data can hide matches. Select any neighbour to compare it on the right. Swap the names to explore outward. Surprise me favours pairs with an exact address in common.

### Check your own domain

Either picker accepts a public hostname, including one outside Canada. Choose **Check … now** to ask Google Public DNS for A and AAAA records with client subnet disabled. RIPEstat network-info supplies routed blocks and origin network numbers. AS overview supplies holder names when available. Routing checks cover at most 12 addresses and six holder lookups per name. A missing route or failed family can hide matches. Lookups can reflect upstream caches. Compare against the selected dated sample or check the second name too. A saved name can be compared with its own earlier answer. No country is inferred for live results.

Live answers stay in memory during that comparison. Clear live checks or reload to discard them. They never enter the archive, page URL, sample totals, share links or CSV. A pasted path, query or fragment is discarded. Only an explicit check contacts the providers, who can see your connection and the values sent to each. Use only public names. A blocked provider may prevent a check without affecting the saved explorer.

The two search fields suggest saved names and a few familiar institution names. Pasting a URL uses only its host for matching. A www host can have different answers from its parent, so a suggested parent needs an explicit selection. For a host outside the sample, the optional DNS Lens link carries only that host in its URL fragment. Select Compare both in DNS Lens to send fresh web queries to the two resolvers. The comparison never looks up typed names automatically.

Open [Canada.ca](https://coolcode.ca/maplehosting/#name=canada.ca) for the latest available evidence or [compare universities](https://coolcode.ca/maplehosting/#f-groups=Universities). In a domain detail, choose another name to compare shared addresses, prefixes, ASNs and estimated countries. Shared view links pin the selected capture, filters and comparison. The group chart keeps other groups visible while one is selected. The change buttons keep all change categories visible. Other filters apply to both. Percentages use matching names in the relevant group. Blue, green, amber and grey segments also carry text counts.

The comparison matches exact names across two chosen captures. New and absent names describe sample membership only. Changes compare sets of public addresses, origin numbers and country codes, plus geography completeness and global rank. Several changes can apply to one name. Missing answers, database revisions, CDN rotation and routing changes can all affect comparisons. DNS status other than success for either query makes geography incomplete in the browser, including older captures. CSV includes previous values. Archive headline counts use the original collector fingerprint and can include rank-only movement.

## Expand or customize

Edit `sample.json`. Set `ranked_limit` to a positive integer and add lowercase .ca hostnames to named arrays under `additional`. Use DNS names without paths. Names are deduplicated across groups. The collector rejects an insufficient ranking prefix, more than 10% failed DNS query pairs, or less than 80% joint network and country coverage of public addresses. Review missing evidence and the generated diff before publishing a manual capture. Keep archived captures intact.

Run the commands below, then `python3 -m http.server 8000 --directory dist`. Test a group, a domain timeline and a CSV. For a local refresh commit the edited configuration, data and new archive file together. Push to main to run the offline build and Pages deployment. Alternatively push configuration changes and run **Data · Collect, check and publish** from Actions to collect immediately. The existing monthly job reads this file automatically.

## Collection and archive

Schedule: **Monthly** (`23 10 3 * *`, UTC). GitHub schedules are best effort. Scheduled and manual runs collect, validate, commit dated snapshots and deploy. A first code push also collects if no saved dataset exists. Other code pushes rebuild the saved dataset offline.

`data/current.json` contains the latest normalized source records and metadata. `archive/YYYY-MM/*.json.gz` retains distinct captured versions; `data/history.json` lists them. Observations include timestamps, so a new capture can have zero substantive changes. An initial capture is labelled baseline. Archive data is tracked in Git and does not expire with Actions artifacts. The site has snapshot selection, filtering, source detail, CSV export and an RSS change feed.

The default build needs no network. Failed source validation does not replace the published dataset. Optional `HEALTHCHECKS_PING_URL` sends start/success/failure pings for collection runs; no accuracy email is implied.

```sh
python3 -m pip install -r requirements.txt
python3 scripts/collect.py
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
```

## Privacy

Suggestions and saved filters run locally. Explicit checks use the external services described above. Shared URL fragments include search terms and filters. Opening a source query sends the displayed name or address to that source. DNS Lens receives a prefilled name and waits for a click. Public data collection runs in GitHub Actions. The shared CoolCode counter records aggregate page opens, without searches or filter values. The explorer and collector run without Cloudflare changes. To enable shared visit counts and private issue reports, add `maplehosting` to the existing `coolcode-visitor-api` Worker’s `toolList` and deploy it, if not already registered. See the [batch setup notes](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tier1-tools.md).

## Software and attribution

Application code is MIT licensed; upstream data retains its original licence and attribution. Follow the source links for original records and terms.

<!-- schedule-reliability -->
## Schedule reliability

Public GitHub repositories can have scheduled workflows disabled after 60 days of inactivity. A separate weekly [schedule guard](.github/workflows/schedule-guard.yml) calls GitHub's enable-workflow API for an explicit list of refresh workflows and itself. It can restore workflows disabled for inactivity, preserves manually disabled workflows, and runs independently of collection failures.

This is an interim mitigation, not a scheduling guarantee: GitHub does not document active-workflow renewal as a permanent exemption, and scheduled runs can be delayed or dropped. A scheduler on our own Linux server is the planned independent trigger. The guard does not collect data, create dummy commits, or change source/check timestamps; successful collection and published data freshness still need monitoring.
<!-- /schedule-reliability -->
