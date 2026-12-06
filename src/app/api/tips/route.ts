import { NextResponse } from "next/server";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");
  const q = searchParams.get("q")?.trim();
  const user = await getSessionUser(req);

  const tips = await prisma.careTip.findMany({
    where: {
      isPublished: true,
      ...(category && category !== "ALL" ? { category } : {}),
      ...(q
        ? {
            OR: [
              { titleEn: { contains: q } },
              { titleHi: { contains: q } },
              { summaryEn: { contains: q } },
              { summaryHi: { contains: q } },
              { contentEn: { contains: q } },
              { contentHi: { contains: q } },
            ],
          }
        : {}),
    },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
  });

  const bookmarks = user
    ? await prisma.careTipBookmark.findMany({
        where: { userId: user.id },
        select: { tipId: true },
      })
    : [];

  return NextResponse.json({
    tips,
    bookmarkedIds: bookmarks.map((b) => b.tipId),
  });
}

export async function POST(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  if (body.action === "TOGGLE_BOOKMARK") {
    const existing = await prisma.careTipBookmark.findUnique({
      where: { userId_tipId: { userId: user.id, tipId: body.tipId } },
    });
    if (existing) {
      await prisma.careTipBookmark.delete({ where: { id: existing.id } });
      return NextResponse.json({ bookmarked: false });
    }
    await prisma.careTipBookmark.create({ data: { userId: user.id, tipId: body.tipId } });
    return NextResponse.json({ bookmarked: true });
  }

  if (!hasRole(user.role, ["ADMIN", "OPS_MANAGER"])) {
    return NextResponse.json({ error: "Admin required" }, { status: 403 });
  }

  const tip = await prisma.careTip.create({
    data: {
      slug: body.slug || `tip-${Date.now()}`,
      category: body.category,
      titleEn: body.titleEn,
      titleHi: body.titleHi || body.titleEn,
      summaryEn: body.summaryEn,
      summaryHi: body.summaryHi || body.summaryEn,
      contentEn: body.contentEn,
      contentHi: body.contentHi || body.contentEn,
      imageUrl: body.imageUrl || "/images/care-tips.jpg",
      isFeatured: Boolean(body.isFeatured),
    },
  });
  return NextResponse.json({ tip }, { status: 201 });
}
