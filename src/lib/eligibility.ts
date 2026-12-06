import { prisma } from "./prisma";

export interface EligibilityCheckResult {
  eligible: boolean;
  requiresManualReview: boolean;
  reason: string;
}

export async function evaluateEligibility(params: {
  age: number;
  hasConditionNote?: boolean;
}): Promise<EligibilityCheckResult> {
  const rule = await prisma.eligibilityRule.findFirst({
    where: { isActive: true },
  });

  const minAuto = rule?.minAutoEligibleAge ?? 60;
  const minCond = rule?.minConditionAge ?? 40;
  const maxCond = rule?.maxConditionAge ?? 59;
  const requireNote = rule?.requireConditionNote ?? true;
  const allowBelowReview = rule?.allowBelowMinReview ?? true;

  if (params.age >= minAuto) {
    return {
      eligible: true,
      requiresManualReview: false,
      reason: `Eligible under standard age rule (${minAuto}+ years).`,
    };
  }

  if (params.age >= minCond && params.age <= maxCond) {
    if (!requireNote || params.hasConditionNote) {
      return {
        eligible: true,
        requiresManualReview: false,
        reason: `Eligible under ${minCond}–${maxCond} functional/health limitation rule.`,
      };
    }
    return {
      eligible: false,
      requiresManualReview: true,
      reason: `Ages ${minCond}–${maxCond} require a brief description of functional/personal hygiene need or admin review.`,
    };
  }

  return {
    eligible: false,
    requiresManualReview: allowBelowReview,
    reason: `Age below ${minCond} is not automatically eligible; a manual review request can be submitted to an authorized administrator.`,
  };
}
