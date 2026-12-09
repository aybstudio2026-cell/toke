import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createTokeServerClient } from "@/lib/supabase/server";
import PublicBookingClient from "@/components/PublicBookingClient";
import type { Complex, Court, PriceRule } from "@/types/database";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const supabase = createTokeServerClient();
  const { data } = await supabase
    .from("complexes")
    .select("name, city, district, description")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (!data) {
    return { title: "Complejo deportivo" };
  }

  const place = [data.district, data.city].filter(Boolean).join(", ");
  return {
    title: `${data.name} — Reserva al toque`,
    description:
      data.description ||
      `Reserva tu cancha en ${data.name}${place ? ` (${place})` : ""} al toque con Yape o Plin y ticket QR.`,
    alternates: {
      canonical: `/${slug}`,
    },
  };
}

async function ComplexBookingContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = createTokeServerClient();

  const { data: complexData } = await supabase
    .from("complexes")
    .select(
      "id, slug, name, description, address, district, city, phone, logo_url, cover_url, yape_number, plin_number, yape_qr_url, open_time, close_time, deposit_percentage, hold_minutes, block_next_hour, plan, is_active"
    )
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (!complexData) {
    notFound();
  }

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
    <PublicBookingClient
      complex={complex}
      courts={(courtsData ?? []) as Court[]}
      priceRules={(rulesData ?? []) as PriceRule[]}
    />
  );
}

export default function ComplexPublicPage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f4f7f5] text-slate-500 flex items-center justify-center text-sm font-mono">
          Cargando canchas...
        </div>
      }
    >
      <ComplexBookingContent params={params} />
    </Suspense>
  );
}
