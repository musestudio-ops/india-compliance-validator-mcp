"use strict";
// India Compliance Validator — deterministic tools (no registry lookups, no network).
// AI-built by Muse Studio. General information/screening only, not tax advice.

const GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const STATE_CODES = {
  "01":"Jammu & Kashmir","02":"Himachal Pradesh","03":"Punjab","04":"Chandigarh","05":"Uttarakhand",
  "06":"Haryana","07":"Delhi","08":"Rajasthan","09":"Uttar Pradesh","10":"Bihar","11":"Sikkim",
  "12":"Arunachal Pradesh","13":"Nagaland","14":"Manipur","15":"Mizoram","16":"Tripura",
  "17":"Meghalaya","18":"Assam","19":"West Bengal","20":"Jharkhand","21":"Odisha","22":"Chhattisgarh",
  "23":"Madhya Pradesh","24":"Gujarat","26":"Dadra & Nagar Haveli and Daman & Diu","27":"Maharashtra",
  "29":"Karnataka","30":"Goa","31":"Lakshadweep","32":"Kerala","33":"Tamil Nadu","34":"Puducherry",
  "35":"Andaman & Nicobar Islands","36":"Telangana","37":"Andhra Pradesh","38":"Ladakh"
};
const PAN_HOLDER = { P:"Individual", C:"Company", H:"Hindu Undivided Family", F:"Firm", A:"Association of Persons",
  T:"Trust", B:"Body of Individuals", L:"Local Authority", J:"Artificial Juridical Person", G:"Government" };

function gstinChecksumOk(g) {
  if (g.length !== 15) return false;
  let total = 0;
  for (let i = 0; i < 14; i++) {
    const val = GSTIN_CHARS.indexOf(g[i]);
    if (val < 0) return false;
    const prod = val * (i % 2 === 1 ? 2 : 1);
    total += Math.floor(prod / 36) + (prod % 36);
  }
  const check = (36 - (total % 36)) % 36;
  return GSTIN_CHARS[check] === g[14];
}

function validatePan(pan) {
  const p = String(pan || "").trim().toUpperCase();
  const errors = [];
  if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(p)) errors.push("PAN must match AAAAA9999A pattern");
  const holder = p.length >= 4 ? PAN_HOLDER[p[3]] : undefined;
  if (p.length >= 4 && !holder) errors.push("4th character is not a recognised holder-type code");
  return { pan: p, valid: errors.length === 0, holder_type: holder || null, errors,
    note: "Format check only. Does not confirm the PAN exists or is active." };
}

function validateGstin(gstin) {
  const g = String(gstin || "").trim().toUpperCase();
  const errors = [];
  if (g.length !== 15) errors.push("GSTIN must be 15 characters");
  if (g.length >= 2 && !/^\d{2}$/.test(g.slice(0, 2))) errors.push("First 2 characters must be the numeric state code");
  let panInfo = null;
  if (g.length === 15) {
    panInfo = validatePan(g.slice(2, 12));
    if (!panInfo.valid) errors.push("Characters 3-12 (PAN segment): " + panInfo.errors.join("; "));
    if (!GSTIN_CHARS.includes(g[12])) errors.push("Character 13 (entity code) is invalid");
    if (g[13] !== "Z") errors.push("Character 14 is conventionally 'Z'");
    if (errors.length === 0 && !gstinChecksumOk(g)) errors.push("Checksum (character 15) does not match");
  }
  return { gstin: g, valid: errors.length === 0,
    state_code: g.length >= 2 ? g.slice(0, 2) : null,
    state_name: STATE_CODES[g.slice(0, 2)] || null,
    pan: g.length === 15 ? g.slice(2, 12) : null,
    pan_holder_type: panInfo ? panInfo.holder_type : null,
    entity_code: g.length === 15 ? g[12] : null, errors,
    note: "Checksum/format validation only. A passing GSTIN may still be cancelled or inactive; registry status needs a GSP lookup." };
}

function validateIfsc(ifsc) {
  const s = String(ifsc || "").trim().toUpperCase();
  const errors = [];
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(s)) errors.push("IFSC must match AAAA0XXXXXX (4 letters, 0, 6 alphanumeric)");
  return { ifsc: s, valid: errors.length === 0,
    bank_code: s.length >= 4 ? s.slice(0, 4) : null,
    branch_code: s.length === 11 ? s.slice(5) : null, errors,
    note: "Format check only. Branch existence needs the RBI IFSC directory." };
}

// Indicative HSN chapter -> common GST rate band (verify against current CBIC rate notifications).
const HSN_BANDS = [
  { prefix: "01", desc: "Live animals", rates: [0, 5] }, { prefix: "10", desc: "Cereals", rates: [0, 5] },
  { prefix: "30", desc: "Pharmaceutical products", rates: [5, 12, 18] },
  { prefix: "33", desc: "Cosmetics / toiletries", rates: [18] }, { prefix: "61", desc: "Apparel (knitted)", rates: [5, 12] },
  { prefix: "62", desc: "Apparel (not knitted)", rates: [5, 12] }, { prefix: "84", desc: "Machinery", rates: [18] },
  { prefix: "85", desc: "Electrical machinery / electronics", rates: [18] }, { prefix: "87", desc: "Vehicles", rates: [18, 28] },
  { prefix: "9983", desc: "Professional / technical services (SAC)", rates: [18] },
  { prefix: "9988", desc: "Manufacturing services (SAC)", rates: [18] }, { prefix: "9963", desc: "Accommodation / food services (SAC)", rates: [5, 18] }
];
function hsnLookup(code) {
  const c = String(code || "").replace(/\D/g, "");
  const hit = HSN_BANDS.filter(b => c.startsWith(b.prefix)).sort((a, b) => b.prefix.length - a.prefix.length)[0];
  return { code: c, matched: !!hit, description: hit ? hit.desc : null,
    indicative_rates_percent: hit ? hit.rates : null,
    note: "Indicative chapter-level band only. Exact rate depends on the full HSN/SAC sub-heading and current CBIC notifications (incl. GST 2.0 rate rationalisation). Verify before invoicing." };
}

function gstCalculate({ amount, rate_percent, inclusive = false, supplier_state, place_of_supply_state }) {
  const amt = Number(amount), rate = Number(rate_percent);
  if (!(amt >= 0) || !(rate >= 0)) throw new Error("amount and rate_percent must be non-negative numbers");
  const taxable = inclusive ? amt * 100 / (100 + rate) : amt;
  const tax = taxable * rate / 100;
  const intra = supplier_state && place_of_supply_state
    ? String(supplier_state).padStart(2, "0") === String(place_of_supply_state).padStart(2, "0") : null;
  const r2 = x => Math.round(x * 100) / 100;
  return { taxable_value: r2(taxable), rate_percent: rate, total_tax: r2(tax),
    supply_type: intra === null ? "unspecified (pass supplier_state + place_of_supply_state)" : (intra ? "intra-state" : "inter-state"),
    CGST: intra ? r2(tax / 2) : 0, SGST_UTGST: intra ? r2(tax / 2) : 0, IGST: intra === false ? r2(tax) : 0,
    invoice_total: r2(taxable + tax) };
}

function invoiceValidate(inv) {
  const errors = [], warnings = [];
  const s = validateGstin(inv.supplier_gstin || "");
  const b = inv.buyer_gstin ? validateGstin(inv.buyer_gstin) : null;
  if (!s.valid) errors.push("Supplier GSTIN invalid: " + s.errors.join("; "));
  if (b && !b.valid) errors.push("Buyer GSTIN invalid: " + b.errors.join("; "));
  const taxable = Number(inv.taxable_value), tax = Number(inv.tax_amount), total = Number(inv.invoice_total);
  if ([taxable, tax, total].some(Number.isNaN)) errors.push("taxable_value, tax_amount, invoice_total must be numbers");
  else if (Math.abs(taxable + tax - total) > 0.02) errors.push(`Arithmetic mismatch: taxable + tax = ${(taxable + tax).toFixed(2)} but invoice_total = ${total}`);
  if (inv.rate_percent != null && !Number.isNaN(taxable) && taxable > 0) {
    const expected = taxable * Number(inv.rate_percent) / 100;
    if (Math.abs(expected - tax) > 0.02) warnings.push(`Tax amount differs from rate math: expected ${expected.toFixed(2)} at ${inv.rate_percent}%`);
  }
  const pos = inv.place_of_supply_state ? String(inv.place_of_supply_state).padStart(2, "0") : null;
  let expectedType = null;
  if (s.valid && pos) expectedType = s.state_code === pos ? "intra-state (CGST+SGST)" : "inter-state (IGST)";
  if (expectedType && inv.tax_type) {
    const t = String(inv.tax_type).toUpperCase();
    if (expectedType.startsWith("intra") && t.includes("IGST")) errors.push("Tax type IGST but supply looks intra-state; expected CGST+SGST");
    if (expectedType.startsWith("inter") && (t.includes("CGST") || t.includes("SGST"))) errors.push("Tax type CGST/SGST but supply looks inter-state; expected IGST");
  }
  return { valid: errors.length === 0, supplier: s, buyer: b, expected_supply_type: expectedType, errors, warnings,
    note: "Screening aid for invoice arithmetic and GSTIN/tax-type consistency. Not a substitute for GSTR-2B matching or tax advice." };
}

function itcScreen(a) {
  const failed = [], blocked = [];
  if (!a.has_tax_invoice) failed.push("tax_invoice_or_debit_note (Sec 16(2)(a))");
  if (!a.received) failed.push("goods_or_services_received (Sec 16(2)(b))");
  if (!a.in_gstr_2b) failed.push("invoice_in_gstr_2b (Sec 16(2)(aa))");
  if (!a.supplier_return_filed) failed.push("supplier_filed_return_and_tax_paid (Sec 16(2)(c))");
  if (a.blocked_category) blocked.push(String(a.blocked_category) + " (Sec 17(5) blocked credit)");
  if (a.supplier_gstin) { const v = validateGstin(a.supplier_gstin); if (!v.valid) failed.push("supplier_gstin_valid"); }
  let verdict = "ELIGIBLE";
  if (blocked.length) verdict = "BLOCKED";
  else if (failed.some(f => f.includes("16(2)(a)") || f.includes("16(2)(b)"))) verdict = "NOT_ELIGIBLE";
  else if (failed.length) verdict = "AT_RISK";
  return { verdict, failed_conditions: failed, blocked: blocked,
    note: "Screen against Sec 16(2) conditions + Sec 17(5) blocked list. Verify against the CGST Act and current notifications." };
}

module.exports = { validateGstin, validatePan, validateIfsc, hsnLookup, gstCalculate, invoiceValidate, itcScreen, gstinChecksumOk };
