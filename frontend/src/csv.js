function cell(value) {
  if (value === null || value === undefined) return 'N/A';
  let text = String(value);
  if (typeof value === 'string' && /^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
export function downloadCsv(filename, headers, rows) {
  const csv = '\uFEFF' + [headers, ...rows].map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n';
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const RESULT_FIELDS = ['id', 'name', 'category', 'reportingMonth', 'gmvPaise', 'transactionCount', 'feeRevenuePaise', 'processingCostsPaise', 'refundHandlingCostsPaise', 'chargebackHandlingCostsPaise', 'fraudLossesPaise', 'supportCostsPaise', 'totalAttributableCostPaise', 'contributionPaise', 'contributionMarginPercent', 'status'];
export function exportResults(merchants, month) {
  downloadCsv(`profitability-${month}.csv`, RESULT_FIELDS, merchants.map((row) => RESULT_FIELDS.map((field) => row[field])));
}
export function exportSimulation(result) {
  const fields = RESULT_FIELDS.slice(4);
  const capitalized = (field) => field[0].toUpperCase() + field.slice(1);
  downloadCsv(`simulation-${result.merchantId}-${result.reportingMonth}.csv`,
    ['id', 'name', 'reportingMonth', 'proposedFeeRatePercent', ...fields.flatMap((field) => [
      `original${capitalized(field)}`, `simulated${capitalized(field)}`,
      field === 'contributionMarginPercent' ? 'differenceContributionMarginPercentagePoints' : `difference${capitalized(field)}`,
    ]), 'assumption'],
    [[result.merchantId, result.baseline.name, result.reportingMonth, result.proposedFeeRatePercent, ...fields.flatMap((field) => {
      const before = result.baseline[field], after = result.scenario[field];
      return [before, after, typeof before === 'number' && typeof after === 'number' ? after - before : null];
    }), result.assumption]]);
}
