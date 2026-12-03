/**
 * Client-safe rules shared by the AI Smart Campaigns brief (Step 1) and the
 * strategy API. Keep this module free of server-only imports.
 */

export const BRIEF_BUDGET_LIMITS = {
  minTotalInr: 500,
  minDailyInr: 100,
  maxTotalInr: 10000000,
  minDurationDays: 1,
  maxDurationDays: 365,
} as const;

export const BRIEF_DURATION_OPTIONS: Array<{ days: number; label: string }> = [
  { days: 7, label: "1 week" },
  { days: 14, label: "2 weeks" },
  { days: 30, label: "1 month" },
  { days: 60, label: "2 months" },
  { days: 90, label: "3 months" },
];

/**
 * Validates the total budget and duration a client enters in the campaign
 * brief. Returns a plain-language error, or null when valid.
 */
export function validateBriefBudget(
  totalBudgetInr: number,
  durationDays: number
): string | null {
  if (
    !Number.isFinite(durationDays) ||
    durationDays < BRIEF_BUDGET_LIMITS.minDurationDays ||
    durationDays > BRIEF_BUDGET_LIMITS.maxDurationDays
  ) {
    return "Choose how long your campaign should run (1 to 365 days).";
  }
  if (
    !Number.isFinite(totalBudgetInr) ||
    totalBudgetInr < BRIEF_BUDGET_LIMITS.minTotalInr
  ) {
    return `Enter a total budget of at least ₹${BRIEF_BUDGET_LIMITS.minTotalInr}.`;
  }
  if (totalBudgetInr > BRIEF_BUDGET_LIMITS.maxTotalInr) {
    return "Total budget is higher than the supported maximum.";
  }
  const minTotalForDuration = BRIEF_BUDGET_LIMITS.minDailyInr * durationDays;
  if (totalBudgetInr < minTotalForDuration) {
    return `Meta needs at least ₹${BRIEF_BUDGET_LIMITS.minDailyInr} per day. For ${durationDays} days, enter at least ₹${minTotalForDuration.toLocaleString("en-IN")} or choose a shorter duration.`;
  }
  return null;
}

export const LAUNCHED_SUBMISSION_STATUSES = [
  "submitted",
  "under_platform_review",
  "active",
] as const;

export function isLaunchedSubmissionStatus(status: string | null | undefined): boolean {
  return (LAUNCHED_SUBMISSION_STATUSES as readonly string[]).includes(status || "");
}
