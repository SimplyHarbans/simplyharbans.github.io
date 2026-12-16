// Compare edits in integer hundredths of a Norwegian krone, just as the saved agreement is compared.
// Empty inputs are incomplete, even when the previous amount was zero.
function amountOre(value) {
  if (typeof value !== 'string') return null;
  const decimal = value.trim();
  if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(decimal)) return null;
  const [whole, fraction = ''] = decimal.split('.');
  const ore = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(ore) && ore <= 99999999 ? ore : null;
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
