import { createClient } from "@supabase/supabase-js";

/** Cliente server-side sin sesión apuntando al schema `toke` (compatible con "use cache") */
export function createTokeServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anon) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY en .env.local"
    );
  }

  return createClient(url, anon, {
    db: { schema: "toke" },
    auth: { persistSession: false },
  });
}
