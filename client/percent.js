// Percent helpers for the reports

const FULL_PERCENT = 100;

// (1, 8) -> 13. No appointments at all is 0, not a division by zero.
function getPercent(part, whole) {
  return whole === 0 ? 0 : Math.round((part / whole) * FULL_PERCENT);
}

// (1, 8) -> "13%"
function formatPercent(part, whole) {
  return `${getPercent(part, whole)}%`;
}

export { getPercent, formatPercent };
