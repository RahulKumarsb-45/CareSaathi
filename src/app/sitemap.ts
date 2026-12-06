import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const activeCities = await prisma.city.findMany({
    where: { isActive: true },
    select: { slug: true, updatedAt: true },
  });

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: new Date(), priority: 1.0 },
    { url: `${baseUrl}/book`, lastModified: new Date(), priority: 0.9 },
    { url: `${baseUrl}/tips`, lastModified: new Date(), priority: 0.8 },
    { url: `${baseUrl}/caregiver`, lastModified: new Date(), priority: 0.7 },
  ];

  const cityRoutes: MetadataRoute.Sitemap = activeCities.map((c) => ({
    url: `${baseUrl}/cities/${c.slug}`,
    lastModified: c.updatedAt,
    priority: 0.8,
  }));

  return [...staticRoutes, ...cityRoutes];
}
