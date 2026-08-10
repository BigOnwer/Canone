export type QuotePricingMode = "UNIT" | "FIXED";

export interface QuotePricingLine {
  qty: number;
  unitPriceCents: number;
  pricingMode?: QuotePricingMode;
}

export interface QuoteAdjustments {
  freightCents?: number;
  installationCents?: number;
  discountCents?: number;
  taxCents?: number;
}

export function toCents(value: number) {
  return Math.round(value * 100);
}

export function fromCents(value: number) {
  return value / 100;
}

export function lineTotalCents({ qty, unitPriceCents, pricingMode = "UNIT" }: QuotePricingLine) {
  return pricingMode === "FIXED"
    ? unitPriceCents
    : Math.round(qty * unitPriceCents);
}

export function quoteTotals(lines: QuotePricingLine[], adjustments: QuoteAdjustments = {}) {
  const subtotalCents = lines.reduce((sum, line) => sum + lineTotalCents(line), 0);
  const freightCents = Math.max(0, adjustments.freightCents ?? 0);
  const installationCents = Math.max(0, adjustments.installationCents ?? 0);
  const taxCents = Math.max(0, adjustments.taxCents ?? 0);
  const discountCents = Math.max(0, adjustments.discountCents ?? 0);
  const totalCents = subtotalCents + freightCents + installationCents + taxCents - discountCents;

  if (totalCents < 0) throw new Error("O desconto não pode ser maior que o valor da proposta.");

  return { subtotalCents, freightCents, installationCents, taxCents, discountCents, totalCents };
}
