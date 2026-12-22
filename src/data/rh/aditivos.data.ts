import "server-only";

import { getSupabaseAdminClient } from "@/lib/supabase/server";
import {
  getCurrentProfile,
  isRhRole,
} from "@/lib/supabase/server-auth";

import type {
  AditivoItem,
  AditivoResumo,
} from "@/types/aditivo";

export async function autorizadoAditivos() {
  const { user, profile } = await getCurrentProfile();

  return Boolean(
    user &&
    profile &&
    profile.status === "ativo" &&
    !profile.must_change_password &&
    isRhRole(profile.role)
  );
}

export async function getAditivos(): Promise<{
  data: AditivoResumo[];
  errorMessage?: string;
}> {
  if (!(await autorizadoAditivos())) {
    return {
      data: [],
      errorMessage: "Acesso nao autorizado.",
    };
  }

  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    return {
      data: [],
      errorMessage: "Banco nao configurado.",
    };
  }

  const { data, error } = await supabase
    .from("internship_contract_addenda")
    .select("*")
    .order("criado_em", { ascending: false })
    .limit(1000);

  if (error) {
    return {
      data: [],
      errorMessage: error.message,
    };
  }

  const rows = (data || []) as AditivoItem[];

  return {
    data: rows.map((item) => ({
      id: item.id,
      contract_id: item.contract_id,
      numero: item.numero,
      data_inicio: item.data_inicio,
      data_fim: item.data_fim,
      status: item.status,
      estudante: item.dados_documento.estagiario.nome,
      empresa: item.dados_documento.empresa.razao_social,
      bolsa_auxilio: Number(item.bolsa_auxilio),
      data_assinatura_original: item.data_assinatura_original,
      seguradora: item.seguradora,
      apolice_numero: item.apolice_numero,
      data_vencimento_seguro: item.data_vencimento_seguro,
    })),
  };
}

export async function getAditivo(id: string) {
  if (!(await autorizadoAditivos())) {
    return {
      data: null,
      errorMessage: "Acesso nao autorizado.",
    };
  }

  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    return {
      data: null,
      errorMessage: "Banco nao configurado.",
    };
  }

  const { data, error } = await supabase
    .from("internship_contract_addenda")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  return {
    data: data as AditivoItem | null,
    errorMessage: error?.message,
  };
}