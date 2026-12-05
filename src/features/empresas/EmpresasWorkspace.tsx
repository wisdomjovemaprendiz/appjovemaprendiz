"use client";

import { Modal } from "@/components/ui/Modal";
import { EstagiariosWorkspace } from "@/features/estagiarios/EstagiariosWorkspace";
import type { EstagiarioListItem } from "@/data/rh/estagiarios.data";
import {
  correspondeEmpresa,
  type EmpresaFiltro,
} from "@/lib/rh/filtros-estagiarios";
import styles from "./EmpresasLayout.module.css";
import { EmpresaForm } from "@/features/empresas/EmpresaForm";
import {
  AlertTriangle,
  Building2,
  UsersRound,
  CheckCircle2,
  Edit,
  Loader2,
  Plus,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

type EmpresaRow = Record<string, any>;
type Tab = "ativas" | "inativas" | "todas";

type ApiResult = {
  ok?: boolean;
  message?: string;
  data?: EmpresaRow;
};

function getValue(row: EmpresaRow | null | undefined, keys: string[], fallback = "") {
  for (const key of keys) {
    const value = row?.[key];

    if (value !== null && value !== undefined && String(value).trim() !== "") {
      return String(value);
    }
  }

  return fallback;
}

function statusClass(status: string) {
  if (status === "ativo") {
    return "border-green-100 bg-green-50 text-green-700";
  }

  return "border-slate-200 bg-slate-100 text-slate-600";
}

function normalizeStatus(value: unknown) {
  return String(value || "ativo").trim().toLowerCase() === "ativo"
    ? "ativo"
    : "inativo";
}

async function parseApiResponse(response: Response): Promise<ApiResult> {
  const text = await response.text();

  if (!text) {
    return {
      ok: response.ok,
      message: response.ok ? "Operação concluída." : "Resposta vazia do servidor.",
    };
  }

  try {
    const json = JSON.parse(text) as ApiResult;

    return {
      ok: Boolean(response.ok && json.ok),
      message: json.message || (response.ok ? "Operação concluída." : "Erro na operação."),
      data: json.data,
    };
  } catch {
    return {
      ok: false,
      message: response.redirected
        ? "Sua sessão pode ter expirado. Faça login novamente."
        : `Resposta inválida do servidor: ${text.slice(0, 180)}`,
    };
  }
}

export function EmpresasWorkspace({
  empresas,
  estagiarios = [],
  estagiariosError,
}: {
  empresas: EmpresaRow[];
  estagiarios?: EstagiarioListItem[];
  estagiariosError?: string;
}) {
  const [rows, setRows] = useState<EmpresaRow[]>(empresas);
  const [tab, setTab] = useState<Tab>("ativas");
  const [search, setSearch] = useState("");
  const [empresaSelecionada, setEmpresaSelecionada] =
    useState<EmpresaRow | null>(null);

  const empresasFiltro = useMemo<EmpresaFiltro[]>(
    () => rows.map((item) => ({
      id: String(item.id),
      nome_fantasia: item.nome_fantasia || null,
      razao_social: item.razao_social || null,
    })),
    [rows]
  );

  const estagiariosVinculados = useMemo(
    () => empresaSelecionada
      ? estagiarios.filter((item) =>
          correspondeEmpresa(
            item,
            empresasFiltro,
            String(empresaSelecionada.id)
          )
        )
      : [],
    [empresaSelecionada, estagiarios, empresasFiltro]
  );
  const [newOpen, setNewOpen] = useState(false);
  const [deleteEmpresa, setDeleteEmpresa] = useState<EmpresaRow | null>(null);
  const [deleteText, setDeleteText] = useState("");
  const [actionMessage, setActionMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const total = rows.length;
    const ativas = rows.filter((item) => normalizeStatus(item.status) === "ativo").length;
    const inativas = rows.filter((item) => normalizeStatus(item.status) !== "ativo").length;
    const comCnpj = rows.filter((item) => getValue(item, ["cnpj"])).length;

    return {
      total,
      ativas,
      inativas,
      comCnpj,
    };
  }, [rows]);

  const filtered = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return rows.filter((empresa) => {
      const status = normalizeStatus(empresa.status);

      if (tab === "ativas" && status !== "ativo") return false;
      if (tab === "inativas" && status === "ativo") return false;

      if (!normalizedSearch) return true;

      const haystack = [
        getValue(empresa, ["razao_social"]),
        getValue(empresa, ["nome_fantasia"]),
        getValue(empresa, ["cnpj"]),
        getValue(empresa, ["responsavel_nome", "nome_responsavel"]),
        getValue(empresa, ["email"]),
        getValue(empresa, ["telefone", "whatsapp"]),
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(normalizedSearch);
    });
  }, [rows, tab, search]);

  async function updateStatus(empresa: EmpresaRow, status: "ativo" | "inativo") {
    const companyId = String(empresa.id || "").trim();

    if (!companyId) {
      setActionMessage({
        ok: false,
        text: "Empresa sem ID. Não foi possível alterar o status.",
      });
      return;
    }

    const nome = getValue(empresa, ["nome_fantasia", "razao_social"], "esta empresa");

    if (status === "inativo") {
      const confirmed = window.confirm(
        `Deseja inativar ${nome}? O histórico será mantido e a empresa sairá da lista de ativas.`,
      );

      if (!confirmed) return;
    }

    if (status === "ativo") {
      const confirmed = window.confirm(`Deseja reativar ${nome}?`);

      if (!confirmed) return;
    }

    setBusyId(companyId);
    setActionMessage(null);

    try {
      const response = await fetch("/api/rh/empresas/status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({
          company_id: companyId,
          status,
          motivo:
            status === "inativo"
              ? "Empresa inativada pelo painel RH."
              : "Empresa reativada pelo painel RH.",
        }),
      });

      const result = await parseApiResponse(response);

      setActionMessage({
        ok: Boolean(result.ok),
        text: result.message || "Resposta recebida.",
      });

      if (result.ok) {
        setRows((current) =>
          current.map((item) =>
            String(item.id) === companyId
              ? {
                  ...item,
                  ...(result.data || {}),
                  status,
                }
              : item,
          ),
        );

        if (status === "inativo") {
          setTab("ativas");
        }

        if (status === "ativo") {
          setTab("inativas");
        }
      }
    } catch (error) {
      setActionMessage({
        ok: false,
        text:
          error instanceof Error
            ? `Erro ao alterar status: ${error.message}`
            : "Erro ao alterar status da empresa.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function excluirInativa() {
    if (!deleteEmpresa) return;

    const companyId = String(deleteEmpresa.id || "").trim();

    if (!companyId) {
      setActionMessage({
        ok: false,
        text: "Empresa sem ID. Não foi possível excluir.",
      });
      return;
    }

    setBusyId(companyId);
    setActionMessage(null);

    try {
      const response = await fetch("/api/rh/empresas/excluir", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({
          company_id: companyId,
          confirm_text: deleteText,
        }),
      });

      const result = await parseApiResponse(response);

      setActionMessage({
        ok: Boolean(result.ok),
        text: result.message || "Resposta recebida.",
      });

      if (result.ok) {
        setRows((current) => current.filter((item) => String(item.id) !== companyId));
        setDeleteEmpresa(null);
        setDeleteText("");
      }
    } catch (error) {
      setActionMessage({
        ok: false,
        text:
          error instanceof Error
            ? `Erro ao excluir empresa: ${error.message}`
            : "Erro ao excluir empresa.",
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="mx-auto w-full min-w-0 max-w-[1600px] px-3 py-6 sm:px-5">
      {actionMessage ? (
        <div
          className={`mb-6 rounded-2xl border p-4 text-sm font-black ${
            actionMessage.ok
              ? "border-green-100 bg-green-50 text-green-700"
              : "border-red-100 bg-red-50 text-red-700"
          }`}
        >
          {actionMessage.text}
        </div>
      ) : null}

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
          <p className="text-xs font-bold text-slate-500">
            Empresas
          </p>
          <p className="mt-2 text-2xl font-black text-blue-950">{stats.total}</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
          <p className="text-xs font-bold text-slate-500">
            Ativas
          </p>
          <p className="mt-2 text-2xl font-black text-blue-950">{stats.ativas}</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
          <p className="text-xs font-bold text-slate-500">
            Inativas
          </p>
          <p className="mt-2 text-2xl font-black text-blue-950">{stats.inativas}</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
          <p className="text-xs font-bold text-slate-500">
            Com CNPJ
          </p>
          <p className="mt-2 text-2xl font-black text-blue-950">{stats.comCnpj}</p>
        </div>
      </div>

      <div className="mb-6 rounded-3xl bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex rounded-2xl bg-slate-100 p-1">
            {[
              { id: "ativas", label: "Ativas" },
              { id: "inativas", label: "Inativas" },
              { id: "todas", label: "Todas" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as Tab)}
                className={`min-h-10 flex-1 rounded-xl px-4 text-sm font-bold ${
                  tab === item.id
                    ? "bg-white text-blue-950 shadow-sm"
                    : "text-slate-500 hover:text-blue-950"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-3 md:flex-row">
            <label className="relative">
              <Search className="pointer-events-none absolute left-4 top-3.5 h-5 w-5 text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Pesquisar empresa..."
                className="h-12 w-full rounded-xl border border-slate-200 pl-12 pr-4 text-sm font-bold outline-none focus:border-blue-500 md:w-80"
              />
            </label>

            <button
              type="button"
              onClick={() => setNewOpen(true)}
              className="btn-wisdom-red inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-sm font-black"
            >
              <Plus className="h-5 w-5" />
              Nova empresa
            </button>
          </div>
        </div>
      </div>

      <div className={styles.listContainer}>

        <div className={styles.listHeader}>
          <div>Empresa</div>
          <div>CNPJ</div>
          <div>Responsavel</div>
          <div>Contato</div>
          <div>Status</div>
          <div className="text-right">Acoes</div>
        </div>

        {filtered.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <Building2 className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-bold text-slate-500">
              Nenhuma empresa encontrada.
            </p>
          </div>
        ) : (
          filtered.map((empresa) => {
            const id = String(empresa.id || "");
            const status = normalizeStatus(empresa.status);
            const isBusy = busyId === id;

            const nome = getValue(
              empresa,
              ["nome_fantasia", "razao_social"],
              "Empresa sem nome"
            );

            const razao = getValue(
              empresa,
              ["razao_social"],
              ""
            );

            const cnpj = getValue(empresa, ["cnpj"], "-");

            const responsavel = getValue(
              empresa,
              ["responsavel_nome", "nome_responsavel"],
              "-"
            );

            const contato = getValue(
              empresa,
              ["telefone", "whatsapp", "email"],
              "-"
            );

            return (
              <article key={id} className={styles.companyRow}>

                <div className={styles.companyName}>
                  <div className="flex min-w-0 items-center gap-3">

                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                      <Building2 className="h-5 w-5" />
                    </div>

                    <div className="min-w-0">

                      <p
                        title={nome}
                        className="break-words text-sm font-black leading-5 text-blue-950"
                      >
                        {nome}
                      </p>

                      {razao && razao !== nome && (
                        <p
                          title={razao}
                          className="mt-1 break-words text-[11px] font-medium leading-4 text-slate-500"
                        >
                          {razao}
                        </p>
                      )}

                    </div>

                  </div>
                </div>

                <div className={styles.cnpj}>
                  <span className={styles.mobileLabel}>CNPJ</span>
                  <p className="whitespace-nowrap text-xs font-bold tabular-nums text-blue-950">
                    {cnpj}
                  </p>
                </div>

                <div className={styles.responsavel}>
                  <span className={styles.mobileLabel}>Responsavel</span>
                  <p
                    title={responsavel}
                    className="break-words text-xs font-medium leading-5 text-slate-700"
                  >
                    {responsavel}
                  </p>
                </div>

                <div className={styles.contato}>
                  <span className={styles.mobileLabel}>Contato</span>
                  <p
                    title={contato}
                    className="text-xs font-medium text-slate-700 [overflow-wrap:anywhere]"
                  >
                    {contato}
                  </p>
                </div>

                <div className={styles.status}>
                  <span
                    className={`inline-flex whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-bold ${statusClass(status)}`}
                  >
                    {status === "ativo" ? "Ativa" : "Inativa"}
                  </span>
                </div>

                <div className={styles.actions}>

                  <button
                    type="button"
                    title="Listar estagiarios"
                    aria-label={`Listar estagiarios de ${nome}`}
                    onClick={() => setEmpresaSelecionada(empresa)}
                    className={`${styles.actionButton} border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100`}
                  >
                    <UsersRound className="h-[18px] w-[18px]" />
                  </button>

                  <Link
                    href={`/rh/empresas/${id}/editar`}
                    title="Editar empresa"
                    aria-label={`Editar ${nome}`}
                    className={`${styles.actionButton} border-blue-700 bg-blue-700 text-white hover:bg-blue-800`}
                  >
                    <Edit className="h-4 w-4" style={{ color: "#ffffff", stroke: "#ffffff" }} />
                  </Link>

                  {status === "ativo" ? (

                    <button
                      type="button"
                      disabled={isBusy}
                      title="Inativar empresa"
                      aria-label={`Inativar ${nome}`}
                      onClick={() =>
                        updateStatus(empresa, "inativo")
                      }
                      className={`${styles.actionButton} border-red-100 bg-red-50 text-red-700 hover:bg-red-100`}
                    >
                      {isBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <XCircle className="h-4 w-4" />
                      )}
                    </button>

                  ) : (

                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        title="Reativar empresa"
                        aria-label={`Reativar ${nome}`}
                        onClick={() =>
                          updateStatus(empresa, "ativo")
                        }
                        className={`${styles.actionButton} border-green-100 bg-green-50 text-green-700 hover:bg-green-100`}
                      >
                        {isBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        title="Excluir empresa"
                        aria-label={`Excluir ${nome}`}
                        onClick={() => {
                          setDeleteText("");
                          setDeleteEmpresa(empresa);
                        }}
                        className={`${styles.actionButton} border-red-200 bg-white text-red-700 hover:bg-red-50`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>

                  )}

                </div>

              </article>
            );
          })
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">

          <p className="text-xs font-medium text-slate-500">
            {filtered.length} empresa(s) encontrada(s)
          </p>

          <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500">

            <span className="flex items-center gap-1.5">
              <UsersRound className="h-4 w-4 text-blue-700" />
              Estagiarios
            </span>

            <span className="flex items-center gap-1.5">
              <Edit className="h-4 w-4 text-blue-700" />
              Editar
            </span>

            <span className="flex items-center gap-1.5">
              <XCircle className="h-4 w-4 text-red-700" />
              Inativar
            </span>

          </div>

        </div>

      </div>

      <Modal
        open={Boolean(empresaSelecionada)}
        onClose={() => setEmpresaSelecionada(null)}
        title={empresaSelecionada
          ? getValue(
              empresaSelecionada,
              ["nome_fantasia", "razao_social"],
              "Empresa"
            )
          : "Empresa"}
        description="Estagiarios vinculados a esta empresa."
        size="wide"
      >
        {empresaSelecionada && (
          estagiariosError ? (
            <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
              Nao foi possivel carregar os estagiarios.
            </div>
          ) : (
            <EstagiariosWorkspace
              key={String(empresaSelecionada.id)}
              estagiarios={estagiariosVinculados}
              empresas={empresasFiltro.filter(
                (item) =>
                  item.id === String(empresaSelecionada.id)
              )}
              empresaInicial={String(empresaSelecionada.id)}
              embedded
            />
          )
        )}
      </Modal>

      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Nova empresa"
        description="Cadastre a empresa, depois continue com vagas, skills e documentos."
        size="xl"
      >
        <EmpresaForm />
      </Modal>

      <Modal
        open={Boolean(deleteEmpresa)}
        onClose={() => setDeleteEmpresa(null)}
        title="Excluir empresa inativa"
        description="Exclusão definitiva. Use apenas para limpar cadastros sem histórico."
      >
        <div className="rounded-2xl border border-red-100 bg-red-50 p-4 text-sm font-bold leading-6 text-red-700">
          <div className="flex gap-3">
            <AlertTriangle className="mt-1 h-5 w-5 shrink-0" />
            <div>
              Esta ação remove a empresa do banco. Empresas com contratos, carnês ou cobranças serão bloqueadas automaticamente.
              <br />
              <strong>{deleteEmpresa ? getValue(deleteEmpresa, ["nome_fantasia", "razao_social"]) : ""}</strong>
            </div>
          </div>
        </div>

        <label className="mt-5 grid gap-2">
          <span className="text-sm font-black text-blue-950">
            Digite EXCLUIR para confirmar
          </span>
          <input
            value={deleteText}
            onChange={(event) => setDeleteText(event.target.value)}
            className="h-12 rounded-xl border border-slate-200 px-4 text-sm font-bold outline-none focus:border-red-500"
          />
        </label>

        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setDeleteEmpresa(null)}
            className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-black text-slate-600"
          >
            Cancelar
          </button>

          <button
            type="button"
            disabled={busyId === String(deleteEmpresa?.id || "") || deleteText.trim().toUpperCase() !== "EXCLUIR"}
            onClick={excluirInativa}
            className="btn-wisdom-red inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-black disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busyId === String(deleteEmpresa?.id || "") ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
            Excluir definitivamente
          </button>
        </div>
      </Modal>
    </section>
  );
}