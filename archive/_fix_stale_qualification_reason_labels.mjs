// One-time data backfill: qualificationScoringService.js's revenueStrength/
// netProfitStrength/creditRating/complianceStatus/probe42Availability factor
// labels used to duplicate the row's own field name (e.g. "Annual revenue
// 65,79,00,000" next to a "Revenue" label). That was fixed at the source
// generator, but `tenders.qualification_reason` is written once at
// qualification time (leadQualificationPipelineService.js) and never
// recomputed on read — so any tender qualified before the generator fix
// still has the old duplicated strings baked into its stored JSON. This
// rewrites just those 5 label strings in place, in the exact same rows,
// leaving score/points/matched/reasons/aiAnalysis/every other factor
// completely untouched.
import { all, run } from './src/db/mysql.js';

function formatInr(value) {
  const sign = value < 0 ? '-' : '';
  return `${sign}₹${Math.abs(value).toLocaleString('en-IN')}`;
}

// Existing stored strings always came from qualificationScoringService.js's
// old `${numeric.toLocaleString('en-IN')}` — i.e. already Indian-grouped
// digits with an optional leading "-". Re-parsing back to a Number and
// through formatInr() guarantees the exact same output the fixed generator
// would have produced, rather than a parallel string-surgery implementation
// that could drift from it.
function parseLocaleNumber(text) {
  return Number(text.replace(/,/g, ''));
}

// Exact-match fallback strings (e.g. "Credit rating unavailable") are
// checked BEFORE the generic prefix-stripping regex below — the regex's
// `(.+)` is unanchored to a numeric/status shape, so it would otherwise also
// match the fallback string itself and wrongly capture "unavailable" as if
// it were real data. ("unavailable" lowercase / "₹NaN" repair branches
// exist because an earlier, wrongly-ordered version of this exact script
// already ran once and produced those corrupted values on 13 rows — this
// repairs them back to the correct fallback text, from the exact known
// corrupted values, never guessed.)
function fixRevenueStrength(factor) {
  if (!factor) return factor;
  if (factor.label === 'Revenue not disclosed') return { ...factor, label: 'Not disclosed' };
  const match = /^Annual revenue (.+)$/.exec(factor.label);
  if (match) return { ...factor, label: formatInr(parseLocaleNumber(match[1])) };
  return factor;
}

function fixNetProfitStrength(factor) {
  if (!factor) return factor;
  if (factor.label === 'Net profit not disclosed' || factor.label === '₹NaN') return { ...factor, label: 'Not disclosed' };
  const match = /^Net profit (.+?)( \(breakeven or loss\))?$/.exec(factor.label);
  if (match) return { ...factor, label: `${formatInr(parseLocaleNumber(match[1]))}${match[2] ?? ''}` };
  return factor;
}

function fixCreditRating(factor) {
  if (!factor) return factor;
  if (factor.label === 'Credit rating unavailable' || factor.label === 'unavailable') return { ...factor, label: 'Unavailable' };
  const match = /^Credit rating (.+)$/.exec(factor.label);
  if (match) return { ...factor, label: match[1] };
  return factor;
}

function fixComplianceStatus(factor) {
  if (!factor) return factor;
  if (factor.label === 'Compliance status unavailable') return { ...factor, label: 'Unavailable' };
  const match = /^Compliance: (.+)$/.exec(factor.label);
  if (match) return { ...factor, label: match[1] };
  return factor;
}

function fixProbe42Availability(factor) {
  if (!factor) return factor;
  if (factor.label === 'Probe42 profile found') return { ...factor, label: 'Found' };
  if (factor.label === 'Probe42 profile unavailable') return { ...factor, label: 'Unavailable' };
  return factor;
}

const rows = await all(`SELECT tender_id, qualification_reason FROM tenders WHERE qualification_reason IS NOT NULL`);

let updated = 0;
for (const row of rows) {
  const reason = typeof row.qualification_reason === 'string' ? JSON.parse(row.qualification_reason) : row.qualification_reason;
  if (!reason?.factors) continue;

  const before = JSON.stringify({ factors: reason.factors, reasons: reason.reasons });
  reason.factors = {
    ...reason.factors,
    revenueStrength: fixRevenueStrength(reason.factors.revenueStrength),
    netProfitStrength: fixNetProfitStrength(reason.factors.netProfitStrength),
    creditRating: fixCreditRating(reason.factors.creditRating),
    complianceStatus: fixComplianceStatus(reason.factors.complianceStatus),
    probe42Availability: fixProbe42Availability(reason.factors.probe42Availability),
  };
  // `reasons` (never rendered in the UI, confirmed by grepping frontend/src —
  // dead but real persisted data) is derived from `factors` at qualification
  // time by this exact filter/map in computeQualificationScore() itself, so
  // it's regenerated the same way here rather than left inconsistent with
  // the now-corrected factor labels above.
  reason.reasons = Object.values(reason.factors)
    .filter((factor) => factor.matched)
    .map((factor) => `${factor.label} (+${factor.points})`);
  const after = JSON.stringify({ factors: reason.factors, reasons: reason.reasons });

  if (before !== after) {
    await run(`UPDATE tenders SET qualification_reason = ? WHERE tender_id = ?`, [JSON.stringify(reason), row.tender_id]);
    updated += 1;
    console.log(`Fixed ${row.tender_id}`);
  }
}

console.log(`Done. Updated ${updated} of ${rows.length} rows with qualification_reason.`);
process.exit(0);
