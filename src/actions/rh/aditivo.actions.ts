"use server";


import { bolsaPorExtenso, prazoPorExtenso } from "@/lib/rh/aditivos-calculos";
import { revalidatePath } from "next/cache";
import {verificarDuracao} from "@/lib/rh/aditivos-duracao";

import { getSupabaseAdminClient } from "@/lib/supabase/server";

import {
  getCurrentProfile,
  isRhRole,
} from "@/lib/supabase/server-auth";

import { getContratoPadraoData } from "@/data/rh/contrato-padrao.data";

import { registrarAuditoria } from "@/lib/audit/server";

import type {
  AditivoInput,
  AditivoStatus,
} from "@/types/aditivo";

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(value + "T00:00:00Z");

  return Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value;
}

function nextDay(value: string) {
  const date = new Date(value + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

function maxEndDate(value: string) {
  const date = new Date(value + "T00:00:00Z");
  date.setUTCFullYear(date.getUTCFullYear() + 2);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

async function authorize() {
  const { user, profile } = await getCurrentProfile();

  if (
    !user ||
    !profile ||
    profile.status !== "ativo" ||
    profile.must_change_password ||
    !isRhRole(profile.role)
  ) {
    return null;
  }

  return user;
}

export async function criarAditivoAction(input: AditivoInput) {
  const user = await authorize();

  if (!user) {
    return { ok: false, message: "Acesso nao autorizado." };
  }

  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    return { ok: false, message: "Banco nao configurado." };
  }

  if (!input || typeof input !== "object" || ![input.contract_id,input.data_inicio,input.data_fim,input.data_emissao,input.data_assinatura_original,input.data_inicio_bolsa,input.data_vencimento_seguro,input.bolsa_auxilio,input.seguradora,input.apolice_numero].every(v=>typeof v==="string")) {
    return {ok:false,message:"Dados do aditivo inválidos."};
  }
  const dates = [
    input.data_inicio,
    input.data_fim,
    input.data_emissao,
    input.data_assinatura_original,
    input.data_inicio_bolsa,
    input.data_vencimento_seguro,
  ];

  if (!dates.every(validDate)) {
    return { ok: false, message: "Informe todas as datas corretamente." };
  }

  if (input.data_fim < input.data_inicio) {
    return { ok: false, message: "Periodo de renovacao invalido." };
  }

  const value = Number(input.bolsa_auxilio.replace(",", "."));
  const bolsaExtenso = bolsaPorExtenso(input.bolsa_auxilio);
  const prazoExtenso = prazoPorExtenso(input.data_inicio,input.data_fim);

  if (
    !input.bolsa_auxilio.trim() ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 9999999999.99
  ) {
    return { ok: false, message: "Valor da bolsa invalido." };
  }

  if (
    !input.seguradora.trim() ||
    !input.apolice_numero.trim() ||
    !bolsaExtenso ||
    !prazoExtenso
  ) {
    return { ok: false, message: "Preencha os campos obrigatorios." };
  }

  if (input.data_vencimento_seguro < input.data_fim) {
    return {
      ok: false,
      message: "A cobertura do seguro deve abranger a vigencia do aditivo.",
    };
  }

  const { data: contract, error: contractError } =
    await supabase
      .from("internship_contracts")
      .select("*")
      .eq("id", input.contract_id)
      .maybeSingle();

  if (
    contractError ||
    !contract ||
    !contract.student_id ||
    !contract.company_id
  ) {
    return {
      ok: false,
      message: "Contrato original nao localizado ou incompleto.",
    };
  }

  if (!["assinado", "vencido"].includes(contract.status)) {
    return {
      ok: false,
      message: "Confirme a formalizacao do contrato original antes de renovar.",
    };
  }

  if (
    !validDate(contract.data_inicio || "") ||
    !validDate(contract.data_fim || "")
  ) {
    return {
      ok: false,
      message: "O contrato original possui datas incompletas.",
    };
  }

  const { data: anteriores, error: previousError } =
    await supabase
      .from("internship_contract_addenda")
      .select("numero,data_fim,status")
      .eq("contract_id", input.contract_id)
      .order("numero", { ascending: false });

  if (previousError) {
    return {
      ok: false,
      message: previousError.message,
    };
  }

  const pending = (anteriores || []).find(
    (item) => !["assinado", "cancelado"].includes(item.status)
  );

  if (pending) {
    return {
      ok: false,
      message: "Existe um aditivo pendente para este contrato.",
    };
  }

  const signed = (anteriores || []).find(
    (item) => item.status === "assinado"
  );

  const previousEnd = signed?.data_fim || contract.data_fim;

  if (input.data_inicio !== nextDay(previousEnd)) {
    return {
      ok: false,
      message: "A renovacao deve iniciar no dia seguinte ao termino da vigencia anterior.",
    };
  }

  if (
    input.data_inicio_bolsa < input.data_inicio ||
    input.data_inicio_bolsa > input.data_fim
  ) {
    return {
      ok: false,
      message: "A vigencia do valor da bolsa deve estar dentro do periodo renovado.",
    };
  }

  if (input.data_fim > maxEndDate(contract.data_inicio)) {
    return {
      ok: false,
      message: "A renovacao ultrapassa dois anos a partir do inicio do contrato. Encaminhe para analise administrativa.",
    };
  }

  try {
    if (!(await verificarDuracao(supabase,contract.student_id,contract.company_id,{data_inicio:input.data_inicio,data_fim:input.data_fim}))) return {ok:false,message:"Tempo acumulado na concedente ultrapassa o limite de dois anos. Encaminhe para revisão administrativa."};
  } catch(e) {return {ok:false,message:e instanceof Error?e.message:"Não foi possível validar a duração acumulada."};}

  const documento = await getContratoPadraoData(
    input.contract_id
  );

  if (!documento.data) {
    return {
      ok: false,
      message: "Nao foi possivel recuperar os dados do contrato.",
    };
  }

  const numero = Number(anteriores?.[0]?.numero || 0) + 1;

  const payload = {
    contract_id: input.contract_id,
    numero,
    data_inicio: input.data_inicio,
    data_fim: input.data_fim,
    data_assinatura_original: input.data_assinatura_original,
    data_emissao: input.data_emissao,
    bolsa_auxilio: value,
    bolsa_auxilio_extenso: bolsaExtenso,
    data_inicio_bolsa: input.data_inicio_bolsa,
    seguradora: input.seguradora.trim(),
    apolice_numero: input.apolice_numero.trim(),
    data_vencimento_seguro: input.data_vencimento_seguro,
    prazo_extenso: prazoExtenso,
    observacoes: typeof input.observacoes === "string" ? input.observacoes.trim() || null : null,
    dados_documento: documento.data,
    status: "rascunho",
    criado_por: user.id,
  };

  const { data, error } = await supabase
    .from("internship_contract_addenda")
    .insert(payload)
    .select("id")
    .single();

  if (error) {
    return {
      ok: false,
      message: error.code === "23505"
        ? "Outro aditivo foi criado simultaneamente. Atualize a pagina."
        : error.message,
    };
  }

  await registrarAuditoria(supabase, {
    acao: "criou_aditivo",
    tabela: "internship_contract_addenda",
    entity_type: "aditivo",
    entity_id: data.id,
    valor_novo: {
      contract_id: input.contract_id,
      numero,
      data_inicio: input.data_inicio,
      data_fim: input.data_fim,
      bolsa_auxilio: value,
      status: "rascunho",
    },
    motivo: "Criacao do termo aditivo de renovacao.",
  });

  revalidatePath("/rh/contratos");
  revalidatePath("/rh/relatorios");
  revalidatePath("/rh");

  return {
    ok: true,
    id: data.id as string,
    message: "Aditivo criado com sucesso.",
  };
}

export async function alterarStatusAditivoAction(
  id: string,
  status: AditivoStatus,
  motivo: string
) {
  if (!(await authorize())) {
    return { ok: false, message: "Acesso nao autorizado." };
  }

  const supabase = getSupabaseAdminClient();

  if (!supabase || !motivo.trim()) {
    return { ok: false, message: "Informe o motivo da alteracao." };
  }

  const { data: anterior, error: readError } = await supabase
    .from("internship_contract_addenda")
    .select("id,status,contract_id")
    .eq("id", id)
    .maybeSingle();

  if (readError || !anterior) {
    return { ok: false, message: "Aditivo nao localizado." };
  }

  const transitions: Record<string, AditivoStatus[]> = {
    rascunho: ["gerado", "cancelado"],
    gerado: ["enviado", "assinado", "cancelado"],
    enviado: ["assinado", "cancelado"],
    assinado: [],
    cancelado: [],
  };

  if (!(transitions[anterior.status] || []).includes(status)) {
    return {
      ok: false,
      message: "Alteracao de status nao permitida.",
    };
  }

  const payload = {
    status,
    atualizado_em: new Date().toISOString(),
    motivo_cancelamento:
      status === "cancelado" ? motivo.trim() : null,
  };

  const { data, error } = await supabase
    .from("internship_contract_addenda")
    .update(payload)
    .eq("id", id)
    .eq("status", anterior.status)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return {
      ok: false,
      message: error?.message || "Registro alterado simultaneamente. Atualize.",
    };
  }

  await registrarAuditoria(supabase, {
    acao: "alterou_status_aditivo",
    tabela: "internship_contract_addenda",
    entity_type: "aditivo",
    entity_id: id,
    valor_anterior: anterior,
    valor_novo: payload,
    motivo,
  });

  revalidatePath("/rh/contratos");
  revalidatePath("/rh/relatorios");
  revalidatePath("/rh");

  return { ok: true, message: "Status atualizado." };
}