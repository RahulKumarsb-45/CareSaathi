import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const expansionSchema = z.object({
  cityName: z.string().min(2).max(100),
  pinCode: z.string().max(10).optional().nullable(),
  contactInfo: z.string().min(5).max(120),
  note: z.string().max(300).optional().nullable(),
});

export async function GET(req: Request) {
  const user = await getSessionUser(req);
  if (!user || !hasRole(user.role, ["ADMIN", "OPS_MANAGER"])) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }
  const requests = await prisma.cityExpansionRequest.findMany({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ requests });
}

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = expansionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please enter a valid city name and phone/email contact." },
      { status: 400 }
    );
  }

  const requestRecord = await prisma.cityExpansionRequest.create({
    data: {
      cityName: parsed.data.cityName.trim(),
      pinCode: parsed.data.pinCode?.trim() || null,
      contactInfo: parsed.data.contactInfo.trim(),
      note: parsed.data.note?.trim() || null,
    },
  });

  return NextResponse.json(
    {
      request: requestRecord,
      message: `Thank you! We have recorded your expansion request for ${requestRecord.cityName} and will notify you when verified caregivers launch there.`,
    },
    { status: 201 }
  );
}
