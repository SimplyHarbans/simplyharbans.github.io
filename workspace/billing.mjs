// Compare edits in integer øre, just as the saved agreement is compared.
// Empty inputs are incomplete, even when the previous amount was zero.
function amountOre(value) {
  if (value.trim() === '') return null;
  const ore = Number(value) * 100;
  const rounded = Math.round(ore);
  return Number.isFinite(ore) && ore >= 0 && rounded <= 99999999 &&
    Math.abs(ore - rounded) < 1e-7 ? rounded : null;
}

export function readBilling({register, invoice}) {
  return {registerOre: amountOre(register), invoiceOre: amountOre(invoice)};
}

export function needsComparison(saved, fields) {
  const edited = readBilling(fields);
  return edited.registerOre !== saved.registerOre || edited.invoiceOre !== saved.invoiceOre;
}

export function differences({registerOre, invoiceOre, approvedOre}) {
  if (registerOre == null || invoiceOre == null) return [];
  const entries = registerOre === invoiceOre
    ? [['Both records', registerOre]]
    : [['Studio register', registerOre], ['Invoice', invoiceOre]];
  return entries.filter(([, amount]) => amount !== approvedOre)
    .map(([label, amount]) => ({label, deltaOre: amount - approvedOre}));
}
