import { Suspense } from "react";
import StaffInviteClient from "@/components/StaffInviteClient";

interface PageProps {
  params: Promise<{ token: string }>;
}

async function StaffInviteInner({ params }: PageProps) {
  const { token } = await params;
  return <StaffInviteClient token={token} />;
}

export default function StaffInvitePage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f4f7f4] text-slate-500 flex items-center justify-center text-sm font-mono">
          Cargando invitación...
        </div>
      }
    >
      <StaffInviteInner params={params} />
    </Suspense>
  );
}
