// English amount-in-words for voucher totals (PKR).
const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function under1000(n: number): string {
  if (n < 20) return ONES[n];
  if (n < 100) return `${TENS[Math.floor(n / 10)]}${n % 10 ? " " + ONES[n % 10] : ""}`;
  return `${ONES[Math.floor(n / 100)]} Hundred${n % 100 ? " " + under1000(n % 100) : ""}`;
}

export function amountInWordsPKR(amount: number): string {
  const n = Math.round(Math.abs(amount) * 100);
  const rupees = Math.floor(n / 100);
  const paisa = n % 100;
  if (rupees === 0 && paisa === 0) return "Zero Rupees Only";
  const parts: string[] = [];
  let rest = rupees;
  const scales: Array<[number, string]> = [[1_000_000_000, "Billion"], [1_000_000, "Million"], [1_000, "Thousand"]];
  for (const [value, name] of scales) {
    if (rest >= value) {
      parts.push(`${under1000(Math.floor(rest / value))} ${name}`);
      rest %= value;
    }
  }
  if (rest > 0) parts.push(under1000(rest));
  let out = `${parts.join(" ")} Rupees`;
  if (paisa > 0) out += ` and ${under1000(paisa)} Paise`;
  return out + " Only";
}
