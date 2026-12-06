import { prisma } from "./prisma";

export interface MatchCriteria {
  cityId: string;
  pinCode: string;
  serviceSlugs: string[];
  genderPref: string; // ANY | FEMALE | MALE
  scheduledDate: Date;
  timeSlot: string;
  preferredCaregiverId?: string | null;
}

export interface CaregiverCandidate {
  caregiverId: string;
  fullName: string;
  gender: string;
  experienceYears: number;
  ratingAverage: number;
  ratingCount: number;
  languages: string[];
  score: number;
  matchReasons: string[];
}

function safeParseArray(jsonStr: string): string[] {
  try {
    const parsed = JSON.parse(jsonStr);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

/**
 * Smart Caregiver Matching Engine:
 * - Strictly excludes unverified, suspended, or untrained caregivers.
 * - Filters by city, active availability, gender preference, PIN code coverage, and approved services.
 * - Ranks by PIN match, experience, and verified customer ratings.
 */
export async function findMatchingCaregivers(
  criteria: MatchCriteria
): Promise<CaregiverCandidate[]> {
  const caregivers = await prisma.caregiver.findMany({
    where: {
      cityId: criteria.cityId,
      verificationStatus: "VERIFIED",
      trainingStatus: "COMPLETED",
      isAvailable: true,
      isSuspended: false,
      ...(criteria.genderPref !== "ANY" ? { gender: criteria.genderPref } : {}),
    },
    include: {
      user: { select: { fullName: true, isActive: true } },
      bookings: {
        where: {
          scheduledDate: criteria.scheduledDate,
          timeSlot: criteria.timeSlot,
          status: {
            notIn: ["CANCELLED", "SERVICE_COMPLETED", "REFUNDED"],
          },
        },
        select: { id: true },
      },
    },
  });

  const candidates: CaregiverCandidate[] = [];

  for (const cg of caregivers) {
    if (!cg.user.isActive) continue;
    // Skip caregivers already booked in the exact same date & time slot
    if (cg.bookings.length > 0) continue;

    const approvedServices = safeParseArray(cg.approvedServices);
    const hasAllServices = criteria.serviceSlugs.every((slug) =>
      approvedServices.includes(slug)
    );
    if (!hasAllServices) continue;

    const areas = safeParseArray(cg.serviceAreas);
    const pinMatch = areas.includes(criteria.pinCode) || areas.includes("ALL");
    if (!pinMatch) continue;

    const languages = safeParseArray(cg.languages);
    const reasons: string[] = ["Verified & trained"];
    let score = 50;

    if (areas.includes(criteria.pinCode)) {
      score += 20;
      reasons.push(`Covers PIN ${criteria.pinCode}`);
    }
    if (criteria.genderPref !== "ANY" && cg.gender === criteria.genderPref) {
      score += 15;
      reasons.push(`Matches ${cg.gender.toLowerCase()} preference`);
    }
    score += Math.min(cg.experienceYears * 2, 15);
    if (cg.experienceYears > 0) {
      reasons.push(`${cg.experienceYears} yrs experience`);
    }
    if (cg.ratingCount > 0) {
      score += Math.round(cg.ratingAverage * 4);
      reasons.push(`${cg.ratingAverage.toFixed(1)}★ (${cg.ratingCount})`);
    }

    if (criteria.preferredCaregiverId && cg.id === criteria.preferredCaregiverId) {
      score += 100;
      reasons.unshift("Requested preferred caregiver");
    }

    candidates.push({
      caregiverId: cg.id,
      fullName: cg.user.fullName,
      gender: cg.gender,
      experienceYears: cg.experienceYears,
      ratingAverage: cg.ratingAverage,
      ratingCount: cg.ratingCount,
      languages,
      score,
      matchReasons: reasons,
    });
  }

  return candidates.sort((a, b) => b.score - a.score);
}
