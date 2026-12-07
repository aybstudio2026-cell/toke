import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createTokeServerClient } from "@/lib/supabase/server";
import CashCloseClient from "@/components/CashCloseClient";
import type { Complex } from "@/types/database";

export const metadata: Metadata = {
  title: "Caja Diaria",
  robots: { index: false, follow: false },
};

interface PageProps {
  params: Promise<{ slug: string }>;
}

async function CajaContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = createTokeServerClient();
  const { data: complexData } = await supabase
    .from("complexes")
    .select(
      "id, slug, name, description, address, district, city, phone, logo_url, cover_url, yape_number, plin_number, yape_qr_url, open_time, close_time, deposit_percentage, hold_minutes, plan, is_active"
    )
    .eq("slug", slug)
    .maybeSingle();

  if (!complexData) notFound();

  return <CashCloseClient complex={complexData as Complex} />;
}

export default function ComplexCajaPage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f4f7f5] text-slate-500 flex items-center justify-center text-sm font-mono">
          Cargando caja...
        </div>
      }
    >
      <CajaContent params={params} />
    </Suspense>
  );
}
