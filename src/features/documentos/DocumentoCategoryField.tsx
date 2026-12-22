"use client";
import { useEffect, useState } from "react";
import { standardDocumentCategories } from "@/lib/rh/documento-categorias";

export function DocumentoCategoryField({ entityType, defaultCategory = "documentos_pessoais", disabled = false }: {
  entityType: string; defaultCategory?: string; disabled?: boolean;
}) {
  const [categories, setCategories] = useState(standardDocumentCategories);
  const [selected, setSelected] = useState(defaultCategory);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(entityType === "estagiario");
  useEffect(() => {
    if (entityType !== "estagiario") return;
    const controller = new AbortController();
    fetch("/api/rh/documentos/categorias", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !data.ok) throw new Error(data.message);
        if (!controller.signal.aborted) setCategories(data.categories);
      }).catch(() => { if (!controller.signal.aborted) setError("Categorias personalizadas indisponíveis. Reabra o formulário para tentar novamente."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [entityType]);
  return (
    <div className="grid gap-2">
      <label className="grid gap-2">
        <span className="text-sm font-black text-blue-950">Categoria</span>
        <select name="category" value={selected} onChange={(event) => setSelected(event.target.value)}
          disabled={disabled} className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold outline-none focus:border-blue-500 disabled:bg-slate-50">
          {categories.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          {entityType === "estagiario" && !error && !loading && <option value="__nova__">+ Criar nova categoria</option>}
        </select>
      </label>
      {loading && <p className="text-xs text-slate-500">Carregando categorias...</p>}
      {error && <p role="alert" className="text-xs font-medium text-amber-700">{error}</p>}
      {selected === "__nova__" && (
        <label className="grid gap-1 rounded-xl border border-blue-100 bg-blue-50/50 p-3">
          <span className="text-sm font-bold text-blue-950">Nome da nova categoria</span>
          <input name="new_category" required minLength={2} maxLength={80} disabled={disabled} placeholder="Ex.: Termos de advertência"
            className="h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500"/>
          <span className="text-xs text-slate-600">A categoria ficará disponível para todos os estagiários. A pasta será criada no Drive ao enviar o arquivo.</span>
        </label>
      )}
    </div>
  );
}
