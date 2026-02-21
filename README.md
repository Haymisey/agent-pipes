# AgentPipes

**A framework of nano-agents for the terminal.** Single-purpose tools that read stdin, write stdout, and pipe together—like Unix commands, but for structured data. No memory, no shared state. One agent, one job.

## Why AgentPipes?

Instead of one giant AI that does everything, you compose tiny agents in a pipeline. Each does one thing. They're fast, local-friendly, and composable. Same idea as `cat | grep | sort`: NDJSON in, NDJSON out.

## Protocol

- **Input:** UTF-8 stdin. Line-delimited JSON (NDJSON) or plain text (use `ai-json` first to normalize).
- **Output:** UTF-8 stdout. One JSON object per line.
- **Stateless:** No persistent state; each process is independent.

## Agents

| Agent | Purpose |
|-------|---------|
| **ai-json** | Normalize input to NDJSON (one object per line). |
| **ai-extract** | Extract a field from text: `amount`, `date`, `email` (`--field=`). |
| **ai-filter** | Pass through only lines matching `--pattern` (optional `--field`, `--invert`). |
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

## Use cases

- **Invoices & receipts** — Extract amounts, dates, vendors; verify totals; export to CSV or spreadsheets.
- **Logs & events** — Normalize log lines to NDJSON, filter by pattern or field, pipe to alerting or analytics.
- **Email triage** — Extract senders, dates, or keywords; filter by domain or subject; feed into other tools.
- **Structured extraction** — Use `ai-extract` for amounts, dates, emails in any text stream; combine with `ai-filter` to keep only relevant lines.

Mix and match agents for your own pipelines.

## Roadmap

- [ ] More agents: summarizer, translator, others (generic and domain-specific).
- [ ] Optional small local model (e.g. 1.5B) per agent for smarter extraction.
- [ ] Publish as npm package and standalone binaries.

## License

MIT
