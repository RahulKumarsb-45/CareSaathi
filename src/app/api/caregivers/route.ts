import { NextResponse } from "next/server";
import { getSessionUser, hasRole, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";

export async function GET(req: Request) {
  const user = await getSessionUser(req);
  const { searchParams } = new URL(req.url);
  const view = searchParams.get("view");

  // Public verified caregiver summary (NEVER expose identity docs or private phone)
  if (view === "public") {
    const caregivers = await prisma.caregiver.findMany({
      where: { verificationStatus: "VERIFIED", isSuspended: false },
      select: {
        id: true,
        gender: true,
        bio: true,
        experienceYears: true,
        languages: true,
        approvedServices: true,
        verificationStatus: true,
        trainingStatus: true,
        ratingAverage: true,
        ratingCount: true,
        user: { select: { fullName: true } },
        city: { select: { name: true } },
      },
    });
    return NextResponse.json({ caregivers });
  }

  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Caregiver's own dashboard data
  if (user.role === "CAREGIVER") {
    const cg = await prisma.caregiver.findUnique({
      where: { userId: user.id },
      include: {
        city: true,
        trainingRecords: { include: { module: true } },
        payouts: { orderBy: { createdAt: "desc" } },
        documents: { select: { id: true, docType: true, status: true, expiresAt: true } },
      },
    });
    const modules = await prisma.trainingModule.findMany();
    return NextResponse.json({ caregiver: cg, trainingModules: modules });
  }

  // Admin: list all caregivers + applications
  if (hasRole(user.role, ["ADMIN", "OPS_MANAGER"])) {
    const [caregivers, applications, modules] = await Promise.all([
      prisma.caregiver.findMany({
        include: {
          user: { select: { fullName: true, mobile: true, email: true } },
          city: { select: { name: true } },
          documents: true,
          trainingRecords: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.caregiverApplication.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.trainingModule.findMany(),
    ]);
    return NextResponse.json({ caregivers, applications, trainingModules: modules });
  }

  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

export async function POST(req: Request) {
  const body = await req.json();

  // Public Caregiver Job Application (Part 3 Recruitment)
  if (body.action === "APPLY") {
    const app = await prisma.caregiverApplication.create({
      data: {
        fullName: body.fullName,
        mobile: body.mobile,
        email: body.email || null,
        gender: body.gender || "FEMALE",
        city: body.city || "Patna",
        pinCode: body.pinCode || "800001",
        education: body.education || "10th/12th Pass",
        experienceYears: Number(body.experienceYears || 0),
        previousEmployment: body.previousEmployment || null,
        skills: JSON.stringify(body.skills || ["bathing-assistance"]),
        languages: JSON.stringify(body.languages || ["hi"]),
        referenceName: body.referenceName || null,
        referencePhone: body.referencePhone || null,
        idDocType: body.idDocType || null,
        idDocLast4: body.idDocLast4 || null,
        status: "APPLIED", // Never auto-verified!
      },
    });
    return NextResponse.json({ application: app }, { status: 201 });
  }

  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Caregiver completes a training module quiz
  if (body.action === "SUBMIT_QUIZ" && user.role === "CAREGIVER") {
    const cg = await prisma.caregiver.findUnique({ where: { userId: user.id } });
    const mod = await prisma.trainingModule.findUnique({ where: { id: body.moduleId } });
    if (!cg || !mod) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const quiz: Array<{ correctIndex: number }> = JSON.parse(mod.quizJson);
    const answers: number[] = body.answers || [];
    let correct = 0;
    quiz.forEach((q, idx) => {
      if (answers[idx] === q.correctIndex) correct += 1;
    });
    const scorePercent = quiz.length > 0 ? Math.round((correct / quiz.length) * 100) : 100;
    const passed = scorePercent >= 70;

    const record = await prisma.trainingCompletion.upsert({
      where: { caregiverId_moduleId: { caregiverId: cg.id, moduleId: mod.id } },
      update: { scorePercent, passed, completedAt: new Date() },
      create: {
        caregiverId: cg.id,
        moduleId: mod.id,
        scorePercent,
        passed,
        refresherDue: new Date(Date.now() + mod.refresherDays * 24 * 60 * 60 * 1000),
      },
    });

    const totalMandatory = await prisma.trainingModule.count({ where: { isMandatory: true } });
    const passedCount = await prisma.trainingCompletion.count({
      where: { caregiverId: cg.id, passed: true },
    });
    if (passedCount >= totalMandatory) {
      await prisma.caregiver.update({
        where: { id: cg.id },
        data: { trainingStatus: "COMPLETED" },
      });
    }

    return NextResponse.json({ record, scorePercent, passed });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();

  // Caregiver updates availability or service areas
  if (user.role === "CAREGIVER" && body.action === "UPDATE_AVAILABILITY") {
    const cg = await prisma.caregiver.update({
      where: { userId: user.id },
      data: {
        isAvailable: typeof body.isAvailable === "boolean" ? body.isAvailable : undefined,
        serviceAreas: body.serviceAreas ? JSON.stringify(body.serviceAreas) : undefined,
      },
    });
    return NextResponse.json({ caregiver: cg });
  }

  // Admin actions: approve recruitment application, verify caregiver, suspend
  if (!hasRole(user.role, ["ADMIN", "OPS_MANAGER"])) {
    return NextResponse.json({ error: "Admin required" }, { status: 403 });
  }

  if (body.action === "UPDATE_APPLICATION") {
    const app = await prisma.caregiverApplication.update({
      where: { id: body.applicationId },
      data: {
        status: body.status,
        adminNotes: body.adminNotes,
        referenceVerified:
          typeof body.referenceVerified === "boolean" ? body.referenceVerified : undefined,
        interviewDate: body.interviewDate ? new Date(body.interviewDate) : undefined,
      },
    });

    // If approved, provision Caregiver user + profile (still verificationStatus = PENDING until docs verified)
    if (body.status === "APPROVED") {
      const existingUser = await prisma.user.findUnique({ where: { mobile: app.mobile } });
      if (!existingUser) {
        const cityRecord = await prisma.city.findFirst({ where: { name: app.city } });
        const passwordHash = await hashPassword("Caregiver@123");
        const newUser = await prisma.user.create({
          data: {
            fullName: app.fullName,
            mobile: app.mobile,
            email: app.email,
            passwordHash,
            role: "CAREGIVER",
            city: app.city,
            pinCode: app.pinCode,
            referralCode: `CG${app.mobile.slice(-4)}${Math.floor(10 + Math.random() * 89)}`,
          },
        });
        await prisma.caregiver.create({
          data: {
            userId: newUser.id,
            cityId: cityRecord?.id ?? null,
            gender: app.gender,
            experienceYears: app.experienceYears,
            languages: app.languages,
            approvedServices: app.skills,
            serviceAreas: JSON.stringify([app.pinCode]),
            availabilitySlots: JSON.stringify({}),
            verificationStatus: "PENDING",
            trainingStatus: "PENDING",
          },
        });
      }
    }

    await writeAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: "CAREGIVER_APPLICATION_UPDATED",
      entityType: "CaregiverApplication",
      entityId: app.id,
      details: { status: app.status },
    });

    return NextResponse.json({ application: app });
  }

  if (body.action === "UPDATE_CAREGIVER_VERIFICATION") {
    const cg = await prisma.caregiver.update({
      where: { id: body.caregiverId },
      data: {
        verificationStatus: body.verificationStatus,
        trainingStatus: body.trainingStatus,
        isSuspended: typeof body.isSuspended === "boolean" ? body.isSuspended : undefined,
      },
    });
    await writeAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: "CAREGIVER_VERIFICATION_UPDATED",
      entityType: "Caregiver",
      entityId: cg.id,
      details: { verificationStatus: cg.verificationStatus, isSuspended: cg.isSuspended },
    });
    return NextResponse.json({ caregiver: cg });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
