const numberFormat = new Intl.NumberFormat("en-US");
const percentFormat = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 0,
});

export function formatNumber(value: number) {
  return numberFormat.format(value);
}

export function formatPercent(value: number) {
  return percentFormat.format(value);
}

const signedPercentFormat = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 0,
  signDisplay: "exceptZero",
});

export function formatSignedPercent(value: number) {
  return signedPercentFormat.format(value);
}
