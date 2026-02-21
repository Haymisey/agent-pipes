# AgentPipes

**Unix-philosophy nano-agents:** single-purpose CLI tools that read stdin, write stdout, and pipe together. No memory, no shared state—just transform the stream.

## Idea

Instead of one giant agent, you run tiny agents in a pipeline:

```bash
cat raw_emails.mbox | ai-json | ai-extract-invoices | ai-verify-totals | ai-csv > finances.csv
```

Each agent does one thing. They’re fast, local-friendly, and composable.

## Install

```bash
cd agent-pipes
npm install
npm run build
npm test
```

## Usage

- **ai-json** — Normalize input to line-delimited JSON (one object per line).
- **ai-extract** — Extract a field from text (e.g. `amount`, `date`, `email`). Use `--field=amount` to choose.
- **ai-extract-invoices** — Extract invoice-like records (amount, date, vendor, description) from NDJSON lines.
- **ai-verify-totals** — Sum a numeric field (e.g. `--field=amount`) and optionally check `--expected=<n>`; adds `total` and `valid` to each line.
- **ai-csv** — Convert NDJSON to CSV.

### Examples

```bash
# Raw text → JSON lines
echo "Hello world" | node dist/agents/ai-json.js
# {"text":"Hello world"}

# Extract amounts from lines
echo '{"text":"Total: $42.00"}' | node dist/agents/ai-extract.js --field=amount
# {"text":"Total: $42.00","amount":"$42.00"}

# Full pipeline: text → json → extract amount → csv
echo '{"text":"Invoice $10.50"}' ; echo '{"text":"Invoice $20.00"}' | node dist/agents/ai-json.js | node dist/agents/ai-extract.js --field=amount | node dist/agents/ai-csv.js
```

### Hero pipeline (invoices → CSV)

```bash
# Sample invoice-like lines → extract invoices → verify totals → CSV
printf '%s\n' '{"text":"Invoice from Acme Inc. Total: $10.50 due 2025-01-15"}' '{"text":"Paid $20.00 to Beta Corp on Jan 2, 2025"}' \
  | node dist/agents/ai-json.js \
  | node dist/agents/ai-extract-invoices.js \
  | node dist/agents/ai-verify-totals.js \
  | node dist/agents/ai-csv.js
```

After `npm run build`, you can link the package and use `ai-json`, `ai-extract`, `ai-extract-invoices`, `ai-verify-totals`, `ai-csv` from anywhere if you add `node_modules/.bin` to PATH or use `npx`.

## Protocol

- **Input:** UTF-8 stdin. Agents accept line-delimited JSON (NDJSON) or plain text (ai-json normalizes to NDJSON).
- **Output:** UTF-8 stdout. One JSON object per line.
- No persistent state; each process is stateless.

## Roadmap

- [ ] Optional small local model (e.g. 1.5B) per agent for smarter extraction
- [x] More agents: `ai-verify-totals`, `ai-extract-invoices`
- [ ] Publish as npm package and standalone binaries

## License

MIT
