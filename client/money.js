// Shows an amount of money: 27470 -> "₪27,470", 1230.5 -> "₪1,230.5"
function formatMoney(amount) {
  return `₪${amount.toLocaleString('he-IL', { maximumFractionDigits: 2 })}`;
}

export { formatMoney };
