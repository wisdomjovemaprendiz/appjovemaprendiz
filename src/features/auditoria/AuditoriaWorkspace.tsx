"use client";

import { useMemo, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import type {
  AuditoriaItem,
  AuditoriaStats,
} from "@/data/rh/auditoria.data";
import {
  Activity,
  Clock3,
  UserRound,
  WalletCards,
  ShieldCheck,
  Search,
  ChevronRight,
  ChevronLeft,
  FileText,
  Building2,
  HelpCircle,
  X,
} from "lucide-react";

const PAGE_SIZE = 20;

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function actionLabel(action: string) {
  const labels: Record<string, string> = {
    criou_usuario_sistema: "Cadastrou usuário",
    atualizou_usuario_sistema: "Atualizou usuário",
    criou_empresa: "Cadastrou empresa",
    atualizou_empresa: "Atualizou empresa",
    inativou_empresa: "Inativou empresa",
    criou_estagiario: "Cadastrou estagiário",
    atualizou_estagiario: "Atualizou estagiário",
    inativou_estagiario: "Inativou estagiário",
    criou_contrato: "Criou contrato",
    alterou_status_contrato: "Alterou situação do contrato",
    atualizou_landing_page: "Atualizou página inicial",
    enviou_imagem_landing: "Enviou imagem da página inicial",
    baixou_pagamento: "Registrou pagamento",
    gerou_pdf: "Gerou documento PDF",
  };

  const value = action.replace(/_/g, " ");
  return labels[action] ||
    value.charAt(0).toUpperCase() + value.slice(1);
}

function areaLabel(item: AuditoriaItem) {
  const area = `${item.entity_type || ""} ${item.tabela || ""}`;

  if (/empresa|compan/i.test(area)) return "Empresas";
  if (/estagi|student/i.test(area)) return "Estagiários";
  if (/contrat|internship/i.test(area)) return "Contratos";
  if (/finance|payment|charge|carne/i.test(area)) return "Financeiro";
  if (/document/i.test(area)) return "Documentos";
  if (/usuario|profile|user/i.test(area)) return "Usuários";
  if (/landing/i.test(area)) return "Página inicial";
  if (/config|setting/i.test(area)) return "Configurações";
  if (/match/i.test(area)) return "Match";
  if (/pendencia|reminder/i.test(area)) return "Pendências";

  return "Sistema";
}

function formatDate(value: string | null) {
  if (!value) return "Não informado";

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) return "Não informado";

  return date.toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Bahia",
  });
}

function isToday(value: string | null) {
  if (!value) return false;

  const options = { timeZone: "America/Bahia" };

  return new Date(value).toLocaleDateString("pt-BR", options) ===
    new Date().toLocaleDateString("pt-BR", options);
}

function isCritical(action: string) {
  return /inativ|cancel|baix|arquiv|pdf|status|exclu/i.test(action);
}

function fieldLabel(key: string) {
  const labels: Record<string, string> = {
    nome: "Nome",
    nome_completo: "Nome completo",
    full_name: "Nome completo",
    nome_fantasia: "Nome fantasia",
    razao_social: "Razão social",
    email: "E-mail",
    telefone: "Telefone",
    phone: "Telefone",
    cpf: "CPF",
    cnpj: "CNPJ",
    rg: "RG",
    endereco: "Endereço",
    serie: "Série escolar",
    turno: "Turno escolar",
    escola: "Escola",
    status: "Situação",
    company_id: "Identificador da empresa",
    student_id: "Identificador do estagiário",
    role: "Perfil de acesso",
    valor_bolsa: "Valor da bolsa",
    observacoes: "Observações",
    motivo: "Motivo",
    data_nascimento: "Data de nascimento",
    created_at: "Data de criação",
    updated_at: "Data de atualização",
    criado_em: "Data de criação",
    atualizado_em: "Data de atualização",
  };

  const value = key.replace(/_/g, " ");
  return labels[key] ||
    value.charAt(0).toUpperCase() + value.slice(1);
}

function safeField(key: string) {
  return !/password|senha|secret|token|api_key|service_role/i.test(key);
}

function toRecord(value: unknown): Record<string, unknown> {
  if (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  ) {
    return value as Record<string, unknown>;
  }

  if (value === null || value === undefined) return {};

  return { valor: value };
}

function comparable(value: unknown): string {
  if (Array.isArray(value)) {
    return "[" + value.map(comparable).join(",") + "]";
  }

  if (value !== null && typeof value === "object") {
    return "{" +
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, val]) => JSON.stringify(key) + ":" + comparable(val))
        .join(",") +
      "}";
  }

  return JSON.stringify(value) ?? "undefined";
}

function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === "") {
    return "Não informado";
  }

  if (typeof value === "boolean") {
    return value ? "Sim" : "Não";
  }

  if (Array.isArray(value)) {
    return value.length
      ? value.map(displayValue).join("\n")
      : "Nenhum item";
  }

  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .filter(([key]) => safeField(key))
      .map(([key, val]) => `${fieldLabel(key)}: ${displayValue(val)}`)
      .join("\n") || "Sem informações exibíveis";
  }

  const labels: Record<string, string> = {
    ativo: "Ativo",
    inativo: "Inativo",
    bloqueado: "Bloqueado",
    rh_master: "Administrador RH",
    rh_operador: "Operador RH",
    rascunho: "Rascunho",
    enviado: "Enviado",
    cancelado: "Cancelado",
    pago: "Pago",
    pendente: "Pendente",
  };

  const text = String(value);

  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return text.split("-").reverse().join("/");
  }

  if (/^\d{4}-\d{2}-\d{2}T/.test(text)) {
    return formatDate(text);
  }

  return labels[text] || text;
}

function getChanges(item: AuditoriaItem) {
  const before = toRecord(item.valor_anterior);
  const after = toRecord(item.valor_novo);

  const keys = item.valor_novo === null
    ? Object.keys(before)
    : Object.keys(after);

  return keys
    .filter(safeField)
    .filter((key) => !/^(id|updated_at|atualizado_em|created_at|criado_em)$/.test(key))
    .filter((key) => comparable(before[key]) !== comparable(after[key]))
    .map((key) => ({
      key,
      label: fieldLabel(key),
      before: before[key],
      after: after[key],
    }));
}

export function AuditoriaWorkspace({
  logs,
  stats,
}: {
  logs: AuditoriaItem[];
  stats: AuditoriaStats;
}) {
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("Todas");
  const [userFilter, setUserFilter] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AuditoriaItem | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  const users = useMemo(() => {
    const map = new Map<string, string>();

    for (const item of logs) {
      const key =
        item.usuario_id ||
        item.usuario_email ||
        item.usuario_nome ||
        "__unknown";

      map.set(key, item.usuario_nome || "Usuário não registrado");
    }

    return Array.from(map.entries()).sort((a, b) =>
      a[1].localeCompare(b[1], "pt-BR")
    );
  }, [logs]);

  const filtered = useMemo(() => {
    const query = normalize(search.trim());

    return logs.filter((item) => {
      const area = areaLabel(item);

      if (tab === "Hoje" && !isToday(item.created_at)) return false;

      if (
        tab === "Cadastros" &&
        !["Empresas", "Estagiários"].includes(area)
      ) return false;

      if (tab === "Financeiro" && area !== "Financeiro") return false;
      if (tab === "Documentos" && area !== "Documentos") return false;
      if (tab === "Críticas" && !isCritical(item.acao)) return false;

      const actorKey =
        item.usuario_id ||
        item.usuario_email ||
        item.usuario_nome ||
        "__unknown";

      if (userFilter && actorKey !== userFilter) return false;

      const text = normalize([
        actionLabel(item.acao),
        item.acao,
        area,
        item.usuario_nome,
        item.usuario_email,
        item.motivo,
        item.entity_id,
        formatDate(item.created_at),
      ].filter(Boolean).join(" "));

      return !query || text.includes(query);
    });
  }, [logs, search, tab, userFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const visible = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const metrics = [
    { label: "Registros", value: stats.total, icon: Activity },
    { label: "Hoje", value: stats.hoje, icon: Clock3 },
    {
      label: "Cadastros",
      value: stats.empresas + stats.estagiarios,
      icon: Building2,
    },
    { label: "Financeiro", value: stats.financeiro, icon: WalletCards },
    { label: "Ações críticas", value: stats.criticas, icon: ShieldCheck },
  ];

  const changes = selected ? getChanges(selected) : [];

  return (
    <section className="mx-auto w-full min-w-0 max-w-7xl space-y-5 px-3 py-6 sm:px-6">

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {metrics.map((metric) => {
          const Icon = metric.icon;

          return (
            <div
              key={metric.label}
              className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <Icon className="mb-3 h-5 w-5 text-blue-700" />
              <p className="text-xs font-bold text-slate-500">
                {metric.label}
              </p>
              <p className="mt-1 text-2xl font-black text-blue-950">
                {metric.value}
              </p>
            </div>
          );
        })}
      </div>

      <div className="min-w-0 space-y-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">

        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 sm:grid-cols-3 xl:grid-cols-6">
          {["Todas", "Hoje", "Cadastros", "Financeiro", "Documentos", "Críticas"].map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => {
                setTab(name);
                setPage(1);
              }}
              className={`min-h-11 min-w-0 rounded-xl px-2 py-2 text-xs font-bold transition ${
                tab === name
                  ? "bg-white text-blue-950 shadow-sm"
                  : "text-slate-500 hover:bg-white"
              }`}
            >
              {name}
            </button>
          ))}
        </div>

        <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,230px)_auto]">

          <div className="relative min-w-0">
            <Search className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Pesquisar ocorrência..."
              className="h-11 w-full min-w-0 rounded-xl border border-slate-200 pl-10 pr-3 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={userFilter}
            onChange={(event) => {
              setUserFilter(event.target.value);
              setPage(1);
            }}
            className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm text-blue-950"
          >
            <option value="">Todos os usuários</option>
            {users.map(([key, name]) => (
              <option key={key} value={key}>{name}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-blue-950"
          >
            <HelpCircle className="h-4 w-4 text-blue-700" />
            Ajuda
          </button>
        </div>

        {(search || userFilter || tab !== "Todas") && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setUserFilter("");
              setTab("Todas");
              setPage(1);
            }}
            className="flex items-center gap-2 text-xs font-bold text-blue-700"
          >
            <X className="h-3.5 w-3.5" />
            Limpar filtros
          </button>
        )}
      </div>

      <div className="w-full min-w-0 rounded-3xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5">

        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-black text-blue-950">
              Histórico de ocorrências
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Clique em uma ocorrência para visualizar os detalhes.
            </p>
          </div>

          <span className="text-xs font-bold text-slate-500">
            {filtered.length} registros
          </span>
        </div>

        <div className="hidden gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-wider text-slate-500 xl:grid xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)_20px]">
          <span>Ocorrência</span>
          <span>Módulo</span>
          <span>Responsável</span>
          <span>Data e hora</span>
          <span />
        </div>

        <div className="space-y-2">
          {visible.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelected(item)}
              className="group grid w-full min-w-0 grid-cols-1 items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-4 text-left transition hover:border-blue-200 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-600 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)_20px]"
            >

              <div className="flex min-w-0 items-center gap-3">
                <div className="shrink-0 rounded-xl bg-blue-100 p-2.5">
                  <FileText className="h-4 w-4 text-blue-700" />
                </div>

                <div className="min-w-0">
                  <p className="break-words text-sm font-black text-blue-950 [overflow-wrap:anywhere]">
                    {actionLabel(item.acao)}
                  </p>

                  {isCritical(item.acao) && (
                    <span className="text-[10px] font-semibold text-amber-700">
                      Operação sensível
                    </span>
                  )}
                </div>
              </div>

              <div className="min-w-0">
                <p className="mb-1 text-[10px] uppercase text-slate-400 xl:hidden">
                  Módulo
                </p>

                <span className="inline-block max-w-full rounded-lg bg-blue-100 px-2 py-1 text-xs font-bold text-blue-800 [overflow-wrap:anywhere]">
                  {areaLabel(item)}
                </span>
              </div>

              <div className="min-w-0">
                <p className="mb-1 text-[10px] uppercase text-slate-400 xl:hidden">
                  Responsável
                </p>

                <div className="flex min-w-0 items-center gap-2">
                  <UserRound className="h-4 w-4 shrink-0 text-slate-400" />
                  <p className="min-w-0 text-xs font-semibold text-slate-700 [overflow-wrap:anywhere]">
                    {item.usuario_nome || "Usuário não registrado"}
                  </p>
                </div>
              </div>

              <div className="min-w-0 text-xs font-semibold text-slate-600">
                {formatDate(item.created_at)}
              </div>

              <ChevronRight className="hidden h-4 w-4 text-blue-700 xl:block" />

            </button>
          ))}

          {visible.length === 0 && (
            <div className="rounded-2xl bg-slate-50 p-10 text-center">
              <FileText className="mx-auto mb-3 h-8 w-8 text-slate-300" />
              <p className="text-sm font-bold text-slate-600">
                Nenhuma ocorrência encontrada.
              </p>
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">

          <p className="text-xs text-slate-500">
            Página {currentPage} de {totalPages}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}
              className="flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-blue-950 disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" />
              Anterior
            </button>

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage(currentPage + 1)}
              className="flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-blue-950 disabled:opacity-30"
            >
              Próxima
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

        </div>

        {logs.length >= 700 && (
          <p className="mt-3 text-xs text-slate-500">
            Exibindo os 700 registros mais recentes disponíveis.
          </p>
        )}
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Detalhes da ocorrência"
        description="Informações e alterações registradas pelo sistema."
        size="xl"
      >
        {selected && (
          <div className="min-w-0 space-y-5">

            <div className="rounded-2xl bg-blue-50 p-4">
              <p className="text-xs font-semibold text-blue-600">Ação realizada</p>
              <p className="mt-1 break-words text-lg font-black text-blue-950">
                {actionLabel(selected.acao)}
              </p>
            </div>

            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              {[
                ["Usuário responsável", selected.usuario_nome || "Usuário não registrado"],
                ["E-mail do responsável", selected.usuario_email || "Não registrado"],
                ["Módulo", areaLabel(selected)],
                ["Data e horário", formatDate(selected.created_at)],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="min-w-0 rounded-xl border border-slate-200 p-3"
                >
                  <p className="text-xs font-bold text-slate-500">{label}</p>
                  <p className="mt-1 text-sm font-bold text-blue-950 [overflow-wrap:anywhere]">
                    {value}
                  </p>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-bold text-slate-500">Motivo da operação</p>
              <p className="mt-2 text-sm text-slate-700 [overflow-wrap:anywhere]">
                {selected.motivo || "Nenhum motivo registrado."}
              </p>
            </div>

            <div>
              <h3 className="mb-3 font-black text-blue-950">
                Informações alteradas
              </h3>

              {changes.length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                  Nenhuma diferença exibível foi identificada nos dados registrados.
                </p>
              ) : (
                <div className="space-y-3">
                  {changes.map((change) => (
                    <div
                      key={change.key}
                      className="min-w-0 rounded-xl border border-slate-200 p-3"
                    >
                      <p className="mb-3 text-sm font-black text-blue-950">
                        {change.label}
                      </p>

                      <div className="grid min-w-0 gap-2 sm:grid-cols-2">

                        <div className="min-w-0 rounded-lg bg-red-50 p-3">
                          <p className="mb-1 text-[10px] font-black uppercase text-red-600">
                            Antes
                          </p>
                          <p className="whitespace-pre-wrap text-sm text-slate-700 [overflow-wrap:anywhere]">
                            {displayValue(change.before)}
                          </p>
                        </div>

                        <div className="min-w-0 rounded-lg bg-emerald-50 p-3">
                          <p className="mb-1 text-[10px] font-black uppercase text-emerald-700">
                            Depois
                          </p>
                          <p className="whitespace-pre-wrap text-sm text-slate-700 [overflow-wrap:anywhere]">
                            {displayValue(change.after)}
                          </p>
                        </div>

                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <details className="rounded-xl border border-slate-200 p-3">
              <summary className="cursor-pointer text-xs font-bold text-slate-500">
                Identificadores técnicos
              </summary>

              <div className="mt-3 space-y-2 text-xs text-slate-600 [overflow-wrap:anywhere]">
                <p>Ocorrência: {selected.id}</p>
                <p>Usuário: {selected.usuario_id || "Não registrado"}</p>
                <p>Registro: {selected.entity_id || "Não informado"}</p>
                <p>Tabela: {selected.tabela || "Não informada"}</p>
              </div>
            </details>

            <button
              type="button"
              onClick={() => setSelected(null)}
              className="w-full rounded-xl bg-blue-950 px-5 py-3 text-sm font-bold text-white hover:bg-blue-900"
            >
              Fechar detalhes
            </button>

          </div>
        )}
      </Modal>

      <Modal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Ajuda da auditoria"
        description="Como consultar o histórico do sistema."
        size="md"
      >
        <div className="space-y-3 text-sm leading-6 text-slate-600">
          <p>Utilize as abas para consultar as operações por categoria.</p>
          <p>Pesquise pelo nome da ação, módulo, data ou responsável.</p>
          <p>Clique na ocorrência para conferir as informações anteriores e posteriores.</p>
          <p>Registros antigos podem não possuir identificação do usuário.</p>
        </div>
      </Modal>

    </section>
  );
}