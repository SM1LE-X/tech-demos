export type OddsFormat = "american" | "decimal" | "implied";

export function clampProb(prob: number): number {
  if (!Number.isFinite(prob)) return 0.5;
  return Math.min(0.999, Math.max(0.001, prob));
}

export function americanToImplied(american: number): number {
  if (!Number.isFinite(american) || american === 0) return 0.5;
  if (american < 0) {
    const abs = Math.abs(american);
    return abs / (abs + 100);
  }
  return 100 / (american + 100);
}

export function impliedToAmerican(prob: number): number {
  const p = clampProb(prob);
  if (p >= 0.5) {
    return -Math.round((p / (1 - p)) * 100);
  }
  return Math.round(((1 - p) / p) * 100);
}

export function decimalToImplied(decimal: number): number {
  if (!Number.isFinite(decimal) || decimal <= 1.0001) return 0.999;
  return 1 / decimal;
}

export function impliedToDecimal(prob: number): number {
  const p = clampProb(prob);
  return 1 / p;
}

export function americanToDecimal(american: number): number {
  if (!Number.isFinite(american) || american === 0) return 2.0;
  if (american < 0) return 1 + 100 / Math.abs(american);
  return 1 + american / 100;
}

export function decimalToAmerican(decimal: number): number {
  return impliedToAmerican(decimalToImplied(decimal));
}

export function parseOddsInput(raw: string, format: OddsFormat): number | null {
  const cleaned = raw.trim().replace(/[%,$¢]/g, "");
  if (!cleaned) return null;
  const val = Number(cleaned);
  if (!Number.isFinite(val)) return null;

  if (format === "american") {
    if (val > -100 && val < 100) return null;
    return americanToImplied(val);
  }
  if (format === "decimal") {
    if (val <= 1.01 || val > 1000) return null;
    return decimalToImplied(val);
  }
  // implied percentage (e.g. 52.4 -> 0.524) or raw decimal (0.524)
  const prob = val > 1 ? val / 100 : val;
  if (prob <= 0.001 || prob >= 0.999) return null;
  return prob;
}

export function formatOddsFromImplied(prob: number, format: OddsFormat): string {
  const p = clampProb(prob);
  if (format === "american") return formatAmerican(impliedToAmerican(p));
  if (format === "decimal") return impliedToDecimal(p).toFixed(2);
  return (p * 100).toFixed(1);
}

export function formatAmerican(american: number): string {
  const rounded = Math.round(american);
  return rounded > 0 ? `+${rounded}` : `${rounded}`;
}

export function formatCents(prob: number): string {
  return `${(prob * 100).toFixed(1)}¢`;
}

export function formatBps(bps: number): string {
  const rounded = Math.round(bps);
  const sign = rounded > 0 ? "+" : "";
  return `${sign}${rounded} bps`;
}

export function formatCompactUsd(amount: number): string {
  if (!Number.isFinite(amount)) return "$0";
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(2)}M`;
  if (amount >= 1_000) return `$${(amount / 1_000).toFixed(1)}K`;
  return `$${amount.toFixed(0)}`;
}
