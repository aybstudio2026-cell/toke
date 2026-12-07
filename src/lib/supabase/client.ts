import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let tokeClient: SupabaseClient<any, "toke"> | null = null;

function getEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY en .env.local"
    );
  }
  return { url, anon };
}

/** Cliente browser único apuntando al schema dedicado `toke` */
export function getTokeBrowserClient() {
  if (!tokeClient) {
    const { url, anon } = getEnv();
    tokeClient = createClient(url, anon, {
      db: { schema: "toke" },
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return tokeClient;
}

/**
 * Acceso al schema `public` reutilizando la MISMA instancia de Supabase
 * (evita crear un segundo GoTrueClient y compartir conflictos de sesión).
 */
export function getPublicBrowserClient() {
  return getTokeBrowserClient().schema("public");
}
