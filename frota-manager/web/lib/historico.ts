import { chamarApi } from "@/lib/api";
import type { Role } from "@/lib/auth";

export type EventoHistorico =
  | "CRIADA"
  | "AGENDADA" // usado pelo seed
  | "INICIADA"
  | "OCORRENCIA_REGISTRADA"
  | "PARADA_REGISTRADA"
  | "VIAGEM_RETOMADA"
  | "CONCLUIDA"
  | "CANCELADA";

/**
 * Um registro do histórico (GET /viagens/:id/historico).
 * O campo `dados` é o "JSON dentro do JSON":
 * - `viagem`: foto da viagem no momento do evento (odômetros já em número);
 * - `detalhes`: informações extras, que mudam conforme o evento
 *   (parada: local/observacao; ocorrência: tipo/descricao/ocorrenciaId);
 * - `autor`: quem fez a ação (registros antigos podem não ter).
 * Tudo é tratado como opcional, para a tela não quebrar com registros antigos ou eventos novos.
 */
export type RegistroHistorico = {
  id: string;
  viagemId: string;
  evento: EventoHistorico | string;
  criadoEm: string;
  dados?: {
    viagem?: {
      origem?: string;
      destino?: string;
      dataSaida?: string;
      previsaoChegada?: string;
      odometroSaida?: number | null;
      odometroChegada?: number | null;
      status?: string;
    };
    detalhes?: Record<string, string | undefined>;
    autor?: { id: string; role: Role };
  } | null;
};

export function listarHistorico(viagemId: string) {
  return chamarApi<RegistroHistorico[]>(`/viagens/${viagemId}/historico`);
}
