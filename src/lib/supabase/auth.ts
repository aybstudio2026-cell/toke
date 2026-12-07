import {
  getPublicBrowserClient,
  getTokeBrowserClient,
} from "@/lib/supabase/client";
import type { ComplexSubscriptionStatus } from "@/types/database";

export interface ComplexAccessResult {
  status: "unauthenticated" | "unauthorized" | "authorized";
  userId: string | null;
  email: string | null;
  isSuperAdmin: boolean;
  role: string | null;
}

/**
 * Valida acceso a un complejo de Toke usando el candado central de A&B Studio:
 * - SUPER_ADMIN en public.profiles tiene acceso total a todos los complejos.
 * - Dueños/Staff deben tener `user_product_access('toke')` activo Y membresía activa en `toke.complex_members`.
 */
export async function checkComplexAccess(
  complexId: string
): Promise<ComplexAccessResult> {
  const toke = getTokeBrowserClient();
  const pub = getPublicBrowserClient();

  const {
    data: { user },
  } = await toke.auth.getUser();

  if (!user) {
    return {
      status: "unauthenticated",
      userId: null,
      email: null,
      isSuperAdmin: false,
      role: null,
    };
  }

  const { data: profile } = await pub
    .from("profiles")
    .select("global_role, is_active")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profile?.is_active && profile.global_role === "SUPER_ADMIN") {
    return {
      status: "authorized",
      userId: user.id,
      email: user.email || null,
      isSuperAdmin: true,
      role: "SUPER_ADMIN",
    };
  }

  const [{ data: prodAccess }, { data: membership }] = await Promise.all([
    pub
      .from("user_product_access")
      .select("is_active")
      .eq("user_id", user.id)
      .eq("product_code", "toke")
      .eq("is_active", true)
      .maybeSingle(),
    toke
      .from("complex_members")
      .select("role, is_active")
      .eq("complex_id", complexId)
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle(),
  ]);

  if (prodAccess?.is_active && membership?.is_active) {
    return {
      status: "authorized",
      userId: user.id,
      email: user.email || null,
      isSuperAdmin: false,
      role: membership.role,
    };
  }

  return {
    status: "unauthorized",
    userId: user.id,
    email: user.email || null,
    isSuperAdmin: false,
    role: null,
  };
}

/**
 * Consulta el estado del periodo piloto (15 días) o suscripción del complejo
 * usando la RPC toke.get_complex_subscription_status (conectada a public.subscriptions).
 * Devuelve null si el parche SQL aún no se ha aplicado en la base de datos.
 */
export async function fetchComplexSubscription(
  complexId: string
): Promise<ComplexSubscriptionStatus | null> {
  try {
    const { data, error } = await getTokeBrowserClient().rpc(
      "get_complex_subscription_status",
      { p_complex_id: complexId }
    );
    if (error || !data) return null;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row || typeof row.is_blocked !== "boolean") return null;
    return row as ComplexSubscriptionStatus;
  } catch {
    return null;
  }
}
