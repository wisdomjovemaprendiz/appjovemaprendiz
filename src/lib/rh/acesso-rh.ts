import { getCurrentProfile, isRhRole } from "@/lib/supabase/server-auth";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

export async function getRhRequestContext() {
  const { user, profile } = await getCurrentProfile();
  if (!user || !profile || profile.status !== "ativo" || !isRhRole(profile.role) || profile.must_change_password) return null;
  const supabase = getSupabaseAdminClient();
  if (!supabase) throw new Error("Banco de dados não configurado.");
  return { user, profile, supabase };
}
export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
