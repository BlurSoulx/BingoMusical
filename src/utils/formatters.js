export function formatYear(year) {
  return `(${year})`;
}

export function formatCardNumber(n) {
  return `Cartón ${String(n).padStart(2, '0')}`;
}
