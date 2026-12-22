export const categoryConfig: Record<string, { label: string; folder: string; code: string }> = {
  documentos_pessoais: { label: "Documentos pessoais", folder: "01_DOCUMENTOS_PESSOAIS", code: "DOC-PESSOAIS" },
  comprovante_residencia: { label: "Comprovante de residência", folder: "02_COMPROVANTE_RESIDENCIA", code: "COMPROVANTE-RESIDENCIA" },
  declaracao_escolar: { label: "Declaração escolar", folder: "03_DECLARACAO_ESCOLAR", code: "DECLARACAO-ESCOLAR" },
  cartao_cnpj: { label: "Cartão CNPJ", folder: "01_CARTAO_CNPJ", code: "CARTAO-CNPJ" },
  contrato_social: { label: "Contrato social", folder: "02_CONTRATO_SOCIAL", code: "CONTRATO-SOCIAL" },
  contrato_assinado: { label: "Contrato assinado", folder: "04_CONTRATOS_ASSINADOS", code: "CONTRATO-ASSINADO" },
  apolice_seguro: { label: "Apólice/seguro", folder: "05_APOLICE_SEGURO", code: "APOLICE-SEGURO" },
  financeiro: { label: "Financeiro", folder: "06_FINANCEIRO", code: "FINANCEIRO" },
  outros: { label: "Outros", folder: "99_OUTROS", code: "OUTROS" },
};
export const standardDocumentCategories = Object.entries(categoryConfig).map(([value, info]) => ({ value, label: info.label }));
export function categorySlug(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR")
    .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}
export function newStudentCategory(value: string) {
  const label = value.trim().replace(/\s+/g, " ");
  if (label.length < 2 || label.length > 80 || !/^[\p{L}\p{N}][\p{L}\p{N} .()&/-]*$/u.test(label)) throw new Error("Informe um nome de categoria com 2 a 80 caracteres, sem símbolos especiais.");
  const slug = categorySlug(label);
  if (!slug || slug.length > 80) throw new Error("Nome de categoria inválido.");
  const standard = standardDocumentCategories.find((item) => categorySlug(item.label) === slug || item.value === slug);
  if (standard) return { key: standard.value, ...categoryConfig[standard.value], standard: true };
  return { key: `extra_${slug}`, label, folder: `PERSONALIZADA_${slug.toUpperCase()}`, code: slug.toUpperCase().replace(/_/g, "-"), standard: false };
}
