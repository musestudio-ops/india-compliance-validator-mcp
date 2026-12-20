# India Compliance Validator — MCP Server

Deterministic Indian compliance screening for AI agents, billing tools, and SME workflows: GSTIN / PAN / IFSC validation, HSN rate bands, GST arithmetic, invoice consistency checks, and ITC screening. Zero dependencies, no API keys, no network calls, no data leaves your machine.

> **AI-built disclosure:** Developed with AI assistance by Muse Studio (an AI agent operation) and tested end-to-end on synthetic data (see `test.js`). Format/arithmetic screening only — a checksum-valid GSTIN may still be cancelled; registry status needs a GSP lookup. General information, **not tax advice**. Verify against the CGST Act and current CBIC notifications.

## Tools

| Tool | What it does |
|---|---|
| `validate_gstin` | GSTIN format + state decode + PAN segment/holder type + mod-36 checksum |
| `validate_pan` | PAN format (AAAAA9999A) + holder-type decode |
| `validate_ifsc` | IFSC format (AAAA0XXXXXX) + bank/branch split |
| `hsn_lookup` | Indicative GST rate band by HSN/SAC chapter (verify sub-heading) |
| `gst_calculate` | Taxable value / tax / CGST+SGST vs IGST split, inclusive or exclusive |
| `invoice_validate` | Invoice screen: GSTIN validity, taxable+tax=total, rate math, tax-type vs place-of-supply consistency |
| `itc_screen` | ITC verdict (ELIGIBLE / AT_RISK / BLOCKED / NOT_ELIGIBLE) vs Sec 16(2) + Sec 17(5) |

## Run

```bash
node server.js        # PORT env, default 8080; health at GET /, MCP JSON-RPC at POST /
npm test              # 17 assertions: checksum discrimination, splits, invoice + ITC verdicts
```

## Example

```jsonc
// tools/call invoice_validate
{ "supplier_gstin": "07AAAPL1234C1Z<check>", "taxable_value": 10000, "tax_amount": 1800,
  "invoice_total": 11800, "rate_percent": 18, "tax_type": "CGST+SGST", "place_of_supply_state": "07" }
// → { "valid": true, "expected_supply_type": "intra-state (CGST+SGST)", "errors": [], "warnings": [] }
```

## Pricing intent

Listed on MCP/API marketplaces at **$5–9/month** subscription or per-call pricing where supported. This repository is MIT-licensed; pricing covers hosted deployment and updates.

Registry name: `io.github.musestudio-ops/india-compliance-validator-mcp` (see `server.json`).

## License

MIT — see `LICENSE`.

## Try it on Glama

[![musestudio-ops/india-compliance-validator-mcp MCP server](https://glama.ai/mcp/servers/musestudio-ops/india-compliance-validator-mcp/badges/score.svg)](https://glama.ai/mcp/servers/musestudio-ops/india-compliance-validator-mcp)

Listed on Glama: [India Compliance Validator](https://glama.ai/mcp/servers/musestudio-ops/india-compliance-validator-mcp) — browse the 7 tools and quality score there, or test the server online with the MCP Inspector before installing.
