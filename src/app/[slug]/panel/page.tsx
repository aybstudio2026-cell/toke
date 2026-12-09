import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createTokeServerClient } from "@/lib/supabase/server";
import AdminPanelClient from "@/components/AdminPanelClient";
import type { Complex, Court, PriceRule } from "@/types/database";

export const metadata: Metadata = {
  title: "Panel de Agenda",
  robots: { index: false, follow: false },
};

interface PageProps {
  params: Promise<{ slug: string }>;
}

async function PanelContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = createTokeServerClient();
  const { data: complexData } = await supabase
    .from("complexes")
    .select(
      "id, slug, name, description, address, district, city, phone, logo_url, cover_url, yape_number, plin_number, yape_qr_url, open_time, close_time, deposit_percentage, hold_minutes, block_next_hour, plan, is_active"
    )
    .eq("slug", slug)
    .maybeSingle();

  if (!complexData) notFound();
  const complex = complexData as Complex;

  const [{ data: courtsData }, { data: rulesData }] = await Promise.all([
    supabase
      .from("courts")
      .select("*")
      .eq("complex_id", complex.id)
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    supabase
      .from("price_rules")
      .select("*")
      .eq("complex_id", complex.id)
      .eq("is_active", true),
  ]);

  return (
    <AdminPanelClient
      complex={complex}
      courts={(courtsData ?? []) as Court[]}
      priceRules={(rulesData ?? []) as PriceRule[]}
    />
  );
}

export default function ComplexPanelPage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f4f7f5] text-slate-500 flex items-center justify-center text-sm font-mono">
          Cargando panel...
        </div>
      }
    >
      <PanelContent params={params} />
    </Suspense>
  );
}
