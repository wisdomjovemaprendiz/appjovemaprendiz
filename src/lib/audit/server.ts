import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseServerAuthClient } from "@/lib/supabase/server-auth";

type AuditPayload = Record<string, unknown>;

async function getAuditActor(): Promise<{
  user_id: string | null;
  user_email: string | null;
}> {
  try {
    const authClient = await createSupabaseServerAuthClient();

    const {
      data: { user },
      error,
    } = await authClient.auth.getUser();

    if (error || !user) {
      return {
        user_id: null,
        user_email: null,
      };
    }

    return {
      user_id: user.id,
      user_email: user.email ?? null,
    };
  } catch {
    return {
      user_id: null,
      user_email: null,
    };
  }
}

export async function registrarAuditoria(
  supabase: SupabaseClient,
  payload: AuditPayload
) {
  const actor = await getAuditActor();

  const auditData = {
    ...payload,
    user_id: actor.user_id,
    user_email: actor.user_email,
  };

  const result = await supabase
    .from("audit_logs")
    .insert(auditData);

  if (result.error) {
    console.error("[AUDITORIA] Falha ao registrar ocorrência", {
      code: result.error.code,
      message: result.error.message,
      action: payload.acao ?? payload.action ?? "desconhecida",
    });
  }

  return result;
}