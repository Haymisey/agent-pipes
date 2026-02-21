# AgentPipes

**A framework of nano-agents for the terminal.** Single-purpose tools that read stdin, write stdout, and pipe together—like Unix commands, but for structured data. No memory, no shared state. One agent, one job.

## Why AgentPipes?

Instead of one giant AI that does everything, you compose tiny agents in a pipeline. Each does one thing. They're fast, local-friendly, and composable. Same idea as `cat | grep | sort`: NDJSON in, NDJSON out.

## Protocol

- **Input:** UTF-8 stdin. Line-delimited JSON (NDJSON) or plain text (use `ai-json` first to normalize).
- **Output:** UTF-8 stdout. One JSON object per line.
- **Stateless:** No persistent state; each process is independent.
- **Empty stdin:** Agents produce no output and exit 0.
- **Invalid JSON lines:** Agents that expect NDJSON typically skip or wrap bad lines (e.g. treat as `{ "text": "..." }`); see each agent’s behavior.

## Agents

| Agent | Purpose |
|-------|---------|
| **ai-json** | Normalize input to NDJSON (one object per line). |
| **ai-extract** | Extract a field from text: `amount`, `date`, `email` (`--field=`). |
| **ai-filter** | Pass through only lines matching `--pattern` (optional `--field`, `--invert`). |
| **ai-dedup** | Deduplicate by `--field` (keep first occurrence). |
| **ai-head** | Pass through first N lines (`--lines=N`, default 10). |
| **ai-sort** | Sort by `--field` (optional `--numeric`, `--reverse`). |
| **ai-summarize** | Add `summary` field (truncate to `--max` chars, default 80). |
| **ai-extract-invoices** | Extract invoice-like records (amount, date, vendor, description). |
| **ai-verify-totals** | Sum a numeric field, optional `--expected=N`; adds `total` and `valid`. |
| **ai-csv** | Convert NDJSON to CSV. |

Run any agent with `--help` or `--version`.

## Install

```bash
git clone https://github.com/Haymisey/agent-pipes.git && cd agent-pipes
npm install
npm run build
npm test
```

After build, use `npx` or add `node_modules/.bin` to PATH to run `ai-json`, `ai-filter`, etc.

### Try it with sample data

Run the example pipelines using the included samples:

**Invoices → CSV:**
```bash
cat samples/invoices.ndjson | node dist/agents/ai-json.js | node dist/agents/ai-extract-invoices.js | node dist/agents/ai-verify-totals.js | node dist/agents/ai-csv.js
```

**Logs: keep only error lines:**
```bash
cat samples/logs.txt | node dist/agents/ai-json.js | node dist/agents/ai-filter.js --pattern=error
```

## Example pipelines

### Invoices → CSV

Extract invoice-like lines, verify totals, output CSV:

```bash
printf '%s\n' '{"text":"Invoice from Acme Inc. Total: $10.50 due 2025-01-15"}' '{"text":"Paid $20.00 to Beta Corp on Jan 2, 2025"}' \
  | node dist/agents/ai-json.js \
  | node dist/agents/ai-extract-invoices.js \
  | node dist/agents/ai-verify-totals.js \
  | node dist/agents/ai-csv.js
```

### Logs: keep only lines containing "error"

```bash
cat app.log | node dist/agents/ai-json.js | node dist/agents/ai-filter.js --pattern=error
```

### Extract emails from text, then filter

```bash
cat messages.txt | node dist/agents/ai-json.js \
  | node dist/agents/ai-extract.js --field=email \
  | node dist/agents/ai-filter.js --field=email --pattern=@company\.com
```

### Quick NDJSON → CSV (any data)

```bash
cat data.ndjson | node dist/agents/ai-csv.js
```

### First 5 lines, then to CSV

```bash
cat samples/invoices.ndjson | node dist/agents/ai-json.js | node dist/agents/ai-head.js --lines=5 | node dist/agents/ai-csv.js
```

### Dedupe by email, then filter

```bash
cat emails.ndjson | node dist/agents/ai-dedup.js --field=email | node dist/agents/ai-filter.js --pattern=@company\.com
```

### Sort invoices by amount, summarize descriptions

```bash
cat samples/invoices.ndjson | node dist/agents/ai-json.js | node dist/agents/ai-extract-invoices.js \
  | node dist/agents/ai-sort.js --field=amount --numeric | node dist/agents/ai-summarize.js --max=40
```

## Pipelines we've tried

These pipelines have been run against the repo samples or similar data:

| Pipeline | Purpose |
|----------|---------|
| `samples/invoices.ndjson` → ai-json → ai-extract-invoices → ai-verify-totals → ai-csv | Invoices to CSV with totals. |
| `samples/logs.txt` → ai-json → ai-filter --pattern=error | Keep only error log lines. |
| Invoices → ai-extract-invoices → ai-sort --field=amount --numeric | Sort by amount. |
| NDJSON → ai-head --lines=5 → ai-csv | First 5 lines to CSV. |
| NDJSON → ai-dedup --field=email | Unique emails. |

## Use cases

- **Invoices & receipts** — Extract amounts, dates, vendors; verify totals; export to CSV or spreadsheets.
- **Logs & events** — Normalize log lines to NDJSON, filter by pattern or field, pipe to alerting or analytics.
- **Email triage** — Extract senders, dates, or keywords; filter by domain or subject; feed into other tools.
- **Structured extraction** — Use `ai-extract` for amounts, dates, emails in any text stream; combine with `ai-filter` to keep only relevant lines.

Mix and match agents for your own pipelines.

## Project structure

```
agent-pipes/
├── src/
│   ├── lib/              # Shared framework code (do not put agents here)
│   │   ├── protocol.ts    # NDJSON stdin/stdout helpers
│   │   ├── cli-help.ts    # --help / --version
│   │   └── protocol.test.ts
│   ├── agents/           # One file per agent; add new agents here
│   │   ├── ai-json.ts
│   │   ├── ai-extract.ts
│   │   ├── ai-filter.ts
│   │   └── ...
│   └── hero-pipeline.test.ts
├── samples/              # Sample data for example pipelines
├── dist/                 # Build output (generated)
├── package.json
└── README.md
```

## Adding an agent

1. **Create** `src/agents/ai-<name>.ts` with a shebang and `main()` that:
   - Calls `handleHelpVersion(...)` from `../lib/cli-help.js` at the start.
   - Reads stdin via `readStdin()` from `../lib/protocol.js`, parses with `parseLines()` / `parseJsonLine()`, and writes with `emitJson()` or `writeStdout()`.
2. **Wire it up** in `package.json`: add an entry under `bin` and a `start:<name>` script pointing at `dist/agents/ai-<name>.js`.
3. **Build** with `npm run build`. Optionally add a `*.test.ts` next to the agent or an integration test in `src/`.
4. **Document** the agent in the README Agents table and in an example pipeline if useful.

Agents must stay stateless: no persistent memory, NDJSON in and out.

## Roadmap

- [x] More agents: dedup, head, sort, summarize (plus extract, filter, invoices, verify-totals, csv).
- [ ] More agents: translator, others (generic and domain-specific).
- [ ] Optional small local model (e.g. 1.5B) per agent for smarter extraction.
- [ ] Publish as npm package and standalone binaries.

## License

MIT
