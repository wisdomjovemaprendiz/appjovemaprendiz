import type { ContratoPadraoData } from "@/data/rh/contrato-padrao.data";

export type AditivoStatus =
  | "rascunho"
  | "gerado"
  | "enviado"
  | "assinado"
  | "cancelado";

export type AditivoItem = {
  id: string;
  contract_id: string;
  numero: number;
  data_inicio: string;
  data_fim: string;
  data_assinatura_original: string;
  data_emissao: string;
  bolsa_auxilio: number;
  bolsa_auxilio_extenso: string;
  data_inicio_bolsa: string;
  seguradora: string;
  apolice_numero: string;
  data_vencimento_seguro: string;
  prazo_extenso: string;
  status: AditivoStatus;
  dados_documento: ContratoPadraoData;
  observacoes: string | null;
  criado_em: string;
};

export type AditivoResumo = {
  id: string;
  contract_id: string;
  numero: number;
  data_inicio: string;
  data_fim: string;
  status: AditivoStatus;
  estudante: string;
  empresa: string;
  bolsa_auxilio: number;
  data_assinatura_original?: string;
  seguradora?: string;
  apolice_numero?: string;
  data_vencimento_seguro?: string;
};

export type AditivoInput = {
  contract_id: string;
  data_inicio: string;
  data_fim: string;
  data_assinatura_original: string;
  data_emissao: string;
  bolsa_auxilio: string;
  bolsa_auxilio_extenso: string;
  data_inicio_bolsa: string;
  seguradora: string;
  apolice_numero: string;
  data_vencimento_seguro: string;
  prazo_extenso: string;
  observacoes: string;
};