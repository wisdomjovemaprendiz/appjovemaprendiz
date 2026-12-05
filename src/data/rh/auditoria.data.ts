import { getSupabaseAdminClient } from "@/lib/supabase/server";

export type AuditoriaItem = {
  id: string;
  acao: string;
  tabela: string | null;
  entity_type: string | null;
  entity_id: string | null;
  usuario_nome: string | null;
  usuario_email: string | null;
  usuario_id: string | null;
  motivo: string | null;
  valor_anterior: unknown;
  valor_novo: unknown;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string | null;
};

export type AuditoriaStats = {
  total: number;
  hoje: number;
  empresas: number;
  estagiarios: number;
  contratos: number;
  financeiro: number;
  documentos: number;
  criticas: number;
};

function str(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return String(value).trim() || null;
}

function dayKey(value: string | Date) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return date.toLocaleDateString("sv-SE", {
    timeZone: "America/Bahia",
  });
}

function critical(action: string) {
  return /inativ|cancel|baix|arquiv|pdf|status|exclu/i.test(action);
}

export async function getAuditoria(): Promise<{
  data: AuditoriaItem[];
  stats: AuditoriaStats;
  errorMessage?: string;
}> {
  const supabase = getSupabaseAdminClient();

  const stats: AuditoriaStats = {
    total: 0,
    hoje: 0,
    empresas: 0,
    estagiarios: 0,
    contratos: 0,
    financeiro: 0,
    documentos: 0,
    criticas: 0,
  };

  if (!supabase) {
    return {
      data: [],
      stats,
      errorMessage: "Supabase não configurado.",
    };
  }

  let result = await supabase
    .from("audit_logs")
    .select("*")
    .order("criado_em", { ascending: false })
    .limit(700);

  if (result.error && result.error.code === "42703") {
    result = await supabase
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(700);
  }

  if (result.error) {
    return {
      data: [],
      stats,
      errorMessage: result.error.message,
    };
  }

  const rows = (result.data ?? []) as Record<string, unknown>[];

  const ids = Array.from(
    new Set(
      rows.map((row) => str(row.user_id)).filter(
        (id): id is string => Boolean(id)
      )
    )
  );

  const profiles = new Map<
    string,
    { nome: string | null; email: string | null }
  >();

  for (let offset = 0; offset < ids.length; offset += 100) {
    const { data, error } = await supabase
      .from("app_profiles")
      .select("id,nome,email")
      .in("id", ids.slice(offset, offset + 100));

    if (error) {
      console.error("[AUDITORIA] Erro ao consultar perfis:", error.message);
      continue;
    }

    for (const profile of data ?? []) {
      profiles.set(String(profile.id), {
        nome: str(profile.nome),
        email: str(profile.email),
      });
    }
  }

  const data: AuditoriaItem[] = rows.map((row) => {
    const userId = str(row.user_id);
    const profile = userId ? profiles.get(userId) : undefined;

    return {
      id: String(row.id),
      acao: str(row.acao || row.action) || "Ação não informada",
      tabela: str(row.tabela || row.table_name),
      entity_type: str(row.entity_type || row.tipo_entidade),
      entity_id: str(row.entity_id || row.entidade_id),
      usuario_id: userId,
      usuario_nome:
        str(row.usuario_nome || row.user_name) ||
        profile?.nome ||
        str(row.user_email) ||
        profile?.email ||
        null,
      usuario_email: str(row.user_email) || profile?.email || null,
      motivo: str(row.motivo || row.reason),
      valor_anterior: row.valor_anterior ?? row.previous_value ?? null,
      valor_novo: row.valor_novo ?? row.new_value ?? null,
      ip_address: str(row.ip_address || row.ip),
      user_agent: str(row.user_agent),
      created_at: str(
        row.criado_em || row.created_at || row.data_hora || row.timestamp
      ),
    };
  });

  stats.total = data.length;

  const today = dayKey(new Date());

  for (const item of data) {
    const area = `${item.entity_type || ""} ${item.tabela || ""}`;

    if (item.created_at && dayKey(item.created_at) === today) stats.hoje++;
    if (/empresa|compan/i.test(area)) stats.empresas++;
    if (/estagi|student/i.test(area)) stats.estagiarios++;
    if (/contrat|internship/i.test(area)) stats.contratos++;
    if (/finance|payment|charge|carne/i.test(area)) stats.financeiro++;
    if (/document/i.test(area)) stats.documentos++;
    if (critical(item.acao)) stats.criticas++;
  }

  return { data, stats };
}