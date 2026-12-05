export type EmpresaFiltro = {
  id: string;
  nome_fantasia: string | null;
  razao_social: string | null;
};

export type VinculoEstagiario = {
  empresa_id?: string | null;
  empresa_atual?: string | null;
  loja_trabalho?: string | null;
};

export function normalizarFiltro(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function nomeEmpresa(empresa: EmpresaFiltro): string {
  return empresa.nome_fantasia ||
    empresa.razao_social ||
    "Empresa sem nome";
}

export function resolverEmpresaId(
  aluno: VinculoEstagiario,
  empresas: EmpresaFiltro[]
): string | null {
  const explicitId = String(aluno.empresa_id || "").trim();

  if (explicitId) {
    return explicitId;
  }

  const aliases = [
    aluno.loja_trabalho,
    aluno.empresa_atual,
  ].map(normalizarFiltro).filter(Boolean);

  if (!aliases.length) return null;

  const matches = empresas.filter((empresa) =>
    [
      empresa.nome_fantasia,
      empresa.razao_social,
    ].map(normalizarFiltro).some(
      (name) => Boolean(name) && aliases.includes(name)
    )
  );

  return matches.length === 1 ? matches[0].id : null;
}

export function nomeEmpresaEstagiario(
  aluno: VinculoEstagiario,
  empresas: EmpresaFiltro[]
): string {
  const id = resolverEmpresaId(aluno, empresas);

  const empresa = empresas.find((item) => item.id === id);

  if (empresa) return nomeEmpresa(empresa);

  return aluno.loja_trabalho ||
    aluno.empresa_atual ||
    "Empresa nao informada";
}

export function correspondeEmpresa(
  aluno: VinculoEstagiario,
  empresas: EmpresaFiltro[],
  filtro: string
): boolean {
  if (!filtro) return true;

  const id = resolverEmpresaId(aluno, empresas);

  if (filtro === "__sem_vinculo") {
    return id === null;
  }

  return id === filtro;
}

export function opcoesDistintas(
  values: Array<string | null | undefined>
): string[] {
  const map = new Map<string, string>();

  for (const value of values) {
    const text = String(value || "").trim();
    const key = normalizarFiltro(text);

    if (key && !map.has(key)) {
      map.set(key, text);
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => a.localeCompare(b, "pt-BR")
  );
}