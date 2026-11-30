# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/shangguanniaoer/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/shangguanniaoer/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: it reads a sealed DefiLlama snapshot of the protocol universe and ranks the protocols that record no token yet by an implied launch value. The value is priced from the snapshot's own market — each protocol's TVL times the median market-cap/TVL multiple of the already-traded protocols in its category (shrunk toward the market-wide median in log space), adjusted for seven-day TVL momentum and for how long the protocol has run tokenless. Every ranked protocol carries a concrete farm plan with costs and times, and the static dashboard (sortable, filterable, with a detail view per protocol and a separate view of protocols already trading) is rendered from the same board the program writes, so page and data can never disagree.

## Run it

```sh
node main.ts --input <snapshot.json|directory>   # writes board.json, data.js, dashboard/, screenshots/ and dossier.json to /output (or $MAKEFUN_OUTPUT_DIR)
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=89k0z65b&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
