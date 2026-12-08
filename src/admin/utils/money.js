const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const cents = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Whole dollars: $1,250. */
export const money = (value) => dollars.format(Number(value) || 0);
/** Dollars and cents: $1,250.40. */
export const moneyCents = (value) => cents.format(Number(value) || 0);
