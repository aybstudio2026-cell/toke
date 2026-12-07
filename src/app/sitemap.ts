import type { MetadataRoute } from "next";
import { createTokeServerClient } from "@/lib/supabase/server";

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://toke.abstudio.pe"
).replace(/\/+$/, "");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseEntries: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      changeFrequency: "weekly",
      priority: 1,
    },
  ];

  try {
    const supabase = createTokeServerClient();
    const { data } = await supabase
      .from("complexes")
      .select("slug, updated_at")
      .eq("is_active", true);

    const complexEntries: MetadataRoute.Sitemap = (data ?? []).map((c) => ({
      url: `${SITE_URL}/${c.slug}`,
      lastModified: c.updated_at ? new Date(c.updated_at) : undefined,
      changeFrequency: "daily",
      priority: 0.9,
    }));

    return [...baseEntries, ...complexEntries];
  } catch {
    return baseEntries;
  }
}
