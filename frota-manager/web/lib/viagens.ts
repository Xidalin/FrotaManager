import { chamarApi } from "@/lib/api";

export type StatusViagem = "AGENDADA" | "EM_ANDAMENTO" | "CONCLUIDA" | "CANCELADA";

// Formato devolvido pela API em /viagens.
// Atenção: os odômetros chegam como TEXTO (ex.: "42500.5"), porque o banco usa decimal.
export type Viagem = {
  id: string; // UUID
  veiculoId: number;
  motoristaId: string;
  origem: string;
  destino: string;
  dataSaida: string; // data e hora ISO
  previsaoChegada: string;
  chegadaReal: string | null;
  odometroSaida: string | null;
  odometroChegada: string | null;
  status: StatusViagem;
  ativo: boolean;
  criadoEm: string;
  atualizadoEm: string;
};

export type DadosAgendamento = {
  veiculoId: number;
  motoristaId: string;
  origem: string;
  destino: string;
  dataSaida: string; // ISO com fuso, ex.: "2026-12-05T12:00:00.000Z"
  previsaoChegada: string;
};

export const rotuloStatusViagem: Record<StatusViagem, string> = {
  AGENDADA: "Agendada",
  EM_ANDAMENTO: "Em andamento",
  CONCLUIDA: "Concluída",
  CANCELADA: "Cancelada",
};

export function listarViagens() {
  return chamarApi<Viagem[]>("/viagens");
}

/** Agenda a viagem. A API confere conflitos de agenda (RN-01/RN-02) e responde 409 se houver. */
export function agendarViagem(dados: DadosAgendamento) {
  return chamarApi<Viagem>("/viagens", { metodo: "POST", corpo: dados });
}

/** Inicia: o veículo passa a "Em viagem". Odômetro menor que o atual responde 422 (RN-03). */
export function iniciarViagem(id: string, odometroSaida: number) {
  return chamarApi<Viagem>(`/viagens/${id}/iniciar`, { metodo: "PATCH", corpo: { odometroSaida } });
}

/** Conclui: o veículo volta a "Disponível". Odômetro menor que o atual responde 422 (RN-03). */
export function concluirViagem(id: string, odometroChegada: number) {
  return chamarApi<Viagem>(`/viagens/${id}/concluir`, {
    metodo: "PATCH",
    corpo: { odometroChegada },
  });
}

/** Cancela: só é aceito para viagens ainda agendadas. */
export function cancelarViagem(id: string) {
  return chamarApi<Viagem>(`/viagens/${id}/cancelar`, { metodo: "PATCH" });
}

/** Quilômetros percorridos numa viagem concluída (chegada − saída), ou null. */
export function kmPercorridos(viagem: Viagem): number | null {
  if (viagem.odometroSaida === null || viagem.odometroChegada === null) return null;
  return Number(viagem.odometroChegada) - Number(viagem.odometroSaida);
}

const formatoDataHora = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** Mostra uma data ISO como 05/12/2026, 09:00 (no fuso do computador). */
export function formatarDataHora(iso: string) {
  return formatoDataHora.format(new Date(iso));
}
