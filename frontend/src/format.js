const moneyFormatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
export const money = (paise) => moneyFormatter.format(paise / 100);
export const count = (value) => value.toLocaleString('en-IN');
export const margin = (value) => value === null ? 'N/A' : `${value.toFixed(2)}%`;
export const referenceRate = (value) => value === null ? 'N/A' : `≈ ${value.toFixed(6)}%`;
export const statusLabels = { profitable: 'Profitable', 'loss-making': 'Loss-making', 'break-even': 'Break-even' };
