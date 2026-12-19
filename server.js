#!/usr/bin/env node
"use strict";
// India Compliance Validator — MCP server (Streamable HTTP JSON-RPC, zero dependencies).
// AI-built by Muse Studio. Deterministic format/arithmetic screening; not tax advice.
const http = require("http");
const T = require("./tools.js");

const TOOLS = [
  { name: "validate_gstin", description: "Validate an Indian GSTIN: format, state code/name, PAN segment + holder type, entity code, mod-36 checksum. Format only — does not check registry status.",
    inputSchema: { type: "object", properties: { gstin: { type: "string" } }, required: ["gstin"] } },
  { name: "validate_pan", description: "Validate an Indian PAN format (AAAAA9999A) and decode holder type. Format only.",
    inputSchema: { type: "object", properties: { pan: { type: "string" } }, required: ["pan"] } },
  { name: "validate_ifsc", description: "Validate an Indian bank IFSC format (AAAA0XXXXXX) and split bank/branch codes. Format only.",
    inputSchema: { type: "object", properties: { ifsc: { type: "string" } }, required: ["ifsc"] } },
  { name: "hsn_lookup", description: "Indicative GST rate band for an HSN/SAC chapter prefix, with verification disclaimer.",
    inputSchema: { type: "object", properties: { code: { type: "string" } }, required: ["code"] } },
  { name: "gst_calculate", description: "GST arithmetic: taxable value (inclusive/exclusive), tax, CGST/SGST vs IGST split by supplier vs place-of-supply state codes.",
    inputSchema: { type: "object", properties: { amount: { type: "number" }, rate_percent: { type: "number" }, inclusive: { type: "boolean" }, supplier_state: { type: "string" }, place_of_supply_state: { type: "string" } }, required: ["amount", "rate_percent"] } },
  { name: "invoice_validate", description: "Screen an invoice: supplier/buyer GSTIN validity, taxable+tax=total arithmetic, rate math, CGST/SGST vs IGST consistency with place of supply.",
    inputSchema: { type: "object", properties: { supplier_gstin: { type: "string" }, buyer_gstin: { type: "string" }, taxable_value: { type: "number" }, tax_amount: { type: "number" }, invoice_total: { type: "number" }, rate_percent: { type: "number" }, tax_type: { type: "string" }, place_of_supply_state: { type: "string" } }, required: ["supplier_gstin", "taxable_value", "tax_amount", "invoice_total"] } },
  { name: "itc_screen", description: "Screen ITC eligibility against CGST Act Sec 16(2) conditions and Sec 17(5) blocked credit. Returns ELIGIBLE/AT_RISK/BLOCKED/NOT_ELIGIBLE.",
    inputSchema: { type: "object", properties: { has_tax_invoice: { type: "boolean" }, received: { type: "boolean" }, in_gstr_2b: { type: "boolean" }, supplier_return_filed: { type: "boolean" }, blocked_category: { type: "string" }, supplier_gstin: { type: "string" } }, required: ["has_tax_invoice", "received", "in_gstr_2b", "supplier_return_filed"] } }
];

function callTool(name, args) {
  switch (name) {
    case "validate_gstin": return T.validateGstin(args.gstin);
    case "validate_pan": return T.validatePan(args.pan);
    case "validate_ifsc": return T.validateIfsc(args.ifsc);
    case "hsn_lookup": return T.hsnLookup(args.code);
    case "gst_calculate": return T.gstCalculate(args);
    case "invoice_validate": return T.invoiceValidate(args);
    case "itc_screen": return T.itcScreen(args);
    default: throw new Error("Unknown tool: " + name);
  }
}

function handle(msg) {
  const { id, method, params } = msg || {};
  try {
    if (method === "initialize") return { jsonrpc: "2.0", id, result: { protocolVersion: "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "india-compliance-validator", version: "1.0.0" } } };
    if (method === "ping") return { jsonrpc: "2.0", id, result: {} };
    if (method === "tools/list") return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
    if (method === "tools/call") {
      const out = callTool(params.name, params.arguments || {});
      return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(out, null, 2) }], structuredContent: out } };
    }
    return { jsonrpc: "2.0", id, error: { code: -32601, message: "Method not found: " + method } };
  } catch (e) { return { jsonrpc: "2.0", id, error: { code: -32000, message: String(e.message || e) } }; }
}

const port = Number(process.env.PORT || 8080);
http.createServer((req, res) => {
  if (req.method === "GET") { res.writeHead(200, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ ok: true, server: "india-compliance-validator", version: "1.0.0", tools: TOOLS.map(t => t.name) })); }
  let body = "";
  req.on("data", c => body += c);
  req.on("end", () => {
    let msg; try { msg = JSON.parse(body || "{}"); } catch { res.writeHead(400); return res.end("{}"); }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(handle(msg)));
  });
}).listen(port, () => console.log("india-compliance-validator listening on " + port));
