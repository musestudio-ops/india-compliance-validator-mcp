"use strict";
const T = require("./tools.js");
let fails = 0;
function eq(name, got, want) { const ok = JSON.stringify(got) === JSON.stringify(want); console.log((ok ? "PASS" : "FAIL") + " " + name + (ok ? "" : ` got=${JSON.stringify(got)} want=${JSON.stringify(want)}`)); if (!ok) fails++; }

// Build a checksum-valid GSTIN: 07 (Delhi) + AAAPL1234C (individual PAN) + 1 + Z + check
const base = "07AAAPL1234C1Z";
const CH = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
let total = 0;
for (let i = 0; i < 14; i++) { const p = CH.indexOf(base[i]) * (i % 2 === 1 ? 2 : 1); total += Math.floor(p / 36) + (p % 36); }
const good = base + CH[(36 - (total % 36)) % 36];
eq("gstin valid", T.validateGstin(good).valid, true);
eq("gstin state", T.validateGstin(good).state_name, "Delhi");
eq("gstin holder", T.validateGstin(good).pan_holder_type, "Individual");
eq("gstin bad checksum", T.validateGstin(good.slice(0, 14) + (good[14] === "0" ? "1" : "0")).valid, false);
eq("pan valid", T.validatePan("AAAPL1234C").valid, true);
eq("pan invalid", T.validatePan("AAA1234C").valid, false);
eq("ifsc valid", T.validateIfsc("SBIN0123456").valid, true);
eq("ifsc invalid", T.validateIfsc("SBIN123456").valid, false);
eq("hsn 9983", T.hsnLookup("998314").indicative_rates_percent, [18]);
eq("gst intra", T.gstCalculate({ amount: 10000, rate_percent: 18, supplier_state: "07", place_of_supply_state: "07" }).CGST, 900);
eq("gst inter", T.gstCalculate({ amount: 10000, rate_percent: 18, supplier_state: "07", place_of_supply_state: "27" }).IGST, 1800);
eq("gst inclusive", T.gstCalculate({ amount: 11800, rate_percent: 18, inclusive: true }).taxable_value, 10000);
eq("invoice ok", T.invoiceValidate({ supplier_gstin: good, taxable_value: 10000, tax_amount: 1800, invoice_total: 11800, rate_percent: 18, tax_type: "CGST+SGST", place_of_supply_state: "07" }).valid, true);
eq("invoice arithmetic fail", T.invoiceValidate({ supplier_gstin: good, taxable_value: 10000, tax_amount: 1800, invoice_total: 12000 }).valid, false);
eq("itc eligible", T.itcScreen({ has_tax_invoice: true, received: true, in_gstr_2b: true, supplier_return_filed: true }).verdict, "ELIGIBLE");
eq("itc at-risk", T.itcScreen({ has_tax_invoice: true, received: true, in_gstr_2b: false, supplier_return_filed: true }).verdict, "AT_RISK");
eq("itc blocked", T.itcScreen({ has_tax_invoice: true, received: true, in_gstr_2b: true, supplier_return_filed: true, blocked_category: "motor vehicle" }).verdict, "BLOCKED");
console.log(fails === 0 ? "ALL TESTS PASS" : fails + " FAILURES");
process.exit(fails ? 1 : 0);
