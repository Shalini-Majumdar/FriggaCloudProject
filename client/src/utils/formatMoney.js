export function formatMoney(paise) {
  return `₹${(paise / 100).toFixed(2)}`;
}
