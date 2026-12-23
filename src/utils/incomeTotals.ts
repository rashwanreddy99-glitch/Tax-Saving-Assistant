import { IncomeDetails } from "../types/tax";

export const HOUSE_PROPERTY_LOSS_SETOFF_CAP = -200_000;

export interface IncomeBreakdownItem {
  key: keyof IncomeDetails;
  label: string;
  shortLabel: string;
  value: number;
  isSpecialRate: boolean;
}

/**
 * Returns the sum of all five special-rate income heads (111A, 112A, 112, 115BB, 115BBH).
 * Mirrors `_extract_special_income` in backend/app/services/tax_engine.py.
 */
export function getSpecialRateIncomeTotal(income: IncomeDetails): number {
  return (
    Math.max(0, income.stcg111A ?? 0) +
    Math.max(0, income.ltcg112A ?? 0) +
    Math.max(0, income.ltcg112 ?? 0) +
    Math.max(0, income.lottery115BB ?? 0) +
    Math.max(0, income.vda115BBH ?? 0)
  );
}

/**
 * Computes normal slab-rate gross income using the same Old Regime house-property loss cap (-₹2L)
 * displayed across workspace summaries, or zero-floored for New Regime comparisons.
 */
export function getNormalIncomeTotal(
  income: IncomeDetails,
  options?: { allowHousePropertyLoss?: boolean }
): number {
  const allowLoss = options?.allowHousePropertyLoss ?? true;
  const houseProperty = allowLoss
    ? Math.max(income.houseProperty, HOUSE_PROPERTY_LOSS_SETOFF_CAP)
    : Math.max(0, income.houseProperty);

  return Math.max(
    0,
    income.salary +
      houseProperty +
      income.business +
      income.capitalGains +
      income.interestIncome +
      income.otherIncome
  );
}

/**
 * Computes consistent gross annual income across Dashboard, Income Details, and Reports,
 * including all five special-rate income heads (111A, 112A, 112, 115BB, 115BBH).
 */
export function getGrossIncomeTotal(
  income: IncomeDetails,
  options?: { allowHousePropertyLoss?: boolean }
): number {
  return getNormalIncomeTotal(income, options) + getSpecialRateIncomeTotal(income);
}

/**
 * Returns all positive income heads (normal + special-rate) for chart distributions.
 */
export function getIncomeDistributionSlices(income: IncomeDetails): Array<{ name: string; value: number }> {
  return [
    { name: "Salary", value: Math.max(0, income.salary) },
    { name: "House Property", value: Math.max(0, income.houseProperty) },
    { name: "Business", value: Math.max(0, income.business) },
    { name: "Capital Gains (Normal)", value: Math.max(0, income.capitalGains) },
    { name: "Interest", value: Math.max(0, income.interestIncome) },
    { name: "Other Income", value: Math.max(0, income.otherIncome) },
    { name: "STCG u/s 111A", value: Math.max(0, income.stcg111A ?? 0) },
    { name: "LTCG u/s 112A", value: Math.max(0, income.ltcg112A ?? 0) },
    { name: "LTCG u/s 112", value: Math.max(0, income.ltcg112 ?? 0) },
    { name: "Lottery u/s 115BB", value: Math.max(0, income.lottery115BB ?? 0) },
    { name: "VDA / Crypto u/s 115BBH", value: Math.max(0, income.vda115BBH ?? 0) },
  ].filter((slice) => slice.value > 0);
}
