export const revalidate = 0;
export const dynamic = "force-dynamic";
import { PageHeader } from "@/components/layout/RhShell";
import { EstagiariosWorkspace } from "@/features/estagiarios/EstagiariosWorkspace";
import { getEstagiarios } from "@/data/rh/estagiarios.data";
import { getEmpresas } from "@/data/rh/empresas.data";

export default async function EstagiariosPage({
  searchParams,
}: {
  searchParams: Promise<{ empresa?: string | string[] }>;
}) {
  const params = await searchParams;

  const empresaInicial = typeof params.empresa === "string"
    ? params.empresa
    : "";

  const empresasResult = await getEmpresas();
  const { data: estagiarios, errorMessage } = await getEstagiarios();

  return (
    <>
      <PageHeader
        eyebrow="Cadastro e acompanhamento"
        title="Estagiários"
        description="Dados pessoais, escola, estágio, seguro, documentos e status."
      />

      {errorMessage ? (
        <section className="mx-auto max-w-7xl px-6 pt-6">
          <div className="rounded-2xl border border-yellow-100 bg-yellow-50 p-5 text-sm font-black text-yellow-800">
            {errorMessage}
          </div>
        </section>
      ) : null}

            {empresasResult.errorMessage && (
        <div className="mx-6 mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
          Nao foi possivel carregar as empresas para os filtros.
        </div>
      )}

      <EstagiariosWorkspace
        key={empresaInicial}
        estagiarios={estagiarios}
        empresas={empresasResult.data}
        empresaInicial={empresaInicial}
      />
    </>
  );
}