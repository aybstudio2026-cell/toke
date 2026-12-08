import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createTokeServerClient } from "@/lib/supabase/server";
import BookingTicketClient from "@/components/BookingTicketClient";
import type { Complex, VerifiedTicket } from "@/types/database";

export const metadata: Metadata = {
  title: "Tu Ticket QR",
  robots: { index: false, follow: false },
};

interface PageProps {
  params: Promise<{ slug: string; token: string }>;
}

async function TicketContent({
  params,
}: {
  params: Promise<{ slug: string; token: string }>;
}) {
  const { slug, token } = await params;
  const supabase = createTokeServerClient();

  const [{ data: complexData }, { data: ticketRows }] = await Promise.all([
    supabase
      .from("complexes")
      .select(
        "id, slug, name, description, address, district, city, phone, logo_url, cover_url, yape_number, plin_number, yape_qr_url, open_time, close_time, deposit_percentage, hold_minutes, plan, is_active"
      )
      .eq("slug", slug)
      .eq("is_active", true)
      .maybeSingle(),
    supabase.rpc("verify_booking_by_token", {
      p_token: token,
      p_mark_verified: false,
    }),
  ]);

  const ticket = Array.isArray(ticketRows) ? ticketRows[0] : ticketRows;
  if (!complexData || !ticket || ticket.complex_id !== complexData.id) {
    notFound();
  }

  return (
    <BookingTicketClient
      complex={complexData as Complex}
      initialTicket={ticket as VerifiedTicket}
      token={token}
    />
  );
}

export default function ReservaTokenPage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f4f7f5] text-slate-500 flex items-center justify-center text-sm font-mono">
          Cargando ticket QR...
        </div>
      }
    >
      <TicketContent params={params} />
    </Suspense>
  );
}
