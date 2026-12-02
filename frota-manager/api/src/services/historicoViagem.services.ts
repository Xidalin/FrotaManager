import type { Prisma } from "../generated/prisma/client.js";
import type { PapelUsuario } from "../utils/jwt.js";

export type EventoHistorico =
  | "CRIADA"
  | "INICIADA"
  | "OCORRENCIA_REGISTRADA"
  | "PARADA_REGISTRADA"
  | "VIAGEM_RETOMADA"
  | "CONCLUIDA"
  | "CANCELADA";

export type AutorHistorico = {
  id: string;
  role: PapelUsuario;
};

export type DadosViagemHistorico = {
  id: string;
  veiculoId: number;
  motoristaId: string;
  origem: string;
  destino: string;
  dataSaida: Date;
  previsaoChegada: Date;
  chegadaReal: Date | null;
  odometroSaida: { toNumber(): number } | null;
  odometroChegada: { toNumber(): number } | null;
  status: string;
};

export function registrarHistorico(
  tx: Prisma.TransactionClient,
  viagem: DadosViagemHistorico,
  evento: EventoHistorico,
  detalhes: Record<string, string> = {},
  autor?: AutorHistorico,
) {
  const dados = {
    viagem: {
      id: viagem.id,
      veiculoId: viagem.veiculoId,
      motoristaId: viagem.motoristaId,
      origem: viagem.origem,
      destino: viagem.destino,
      dataSaida: viagem.dataSaida.toISOString(),
      previsaoChegada: viagem.previsaoChegada.toISOString(),
      chegadaReal: viagem.chegadaReal?.toISOString() ?? null,
      odometroSaida: viagem.odometroSaida?.toNumber() ?? null,
      odometroChegada: viagem.odometroChegada?.toNumber() ?? null,
      status: viagem.status,
    },
    detalhes,
    ...(autor === undefined ? {} : { autor }),
  };

  return tx.historicoViagem.create({
    data: {
      viagemId: viagem.id,
      evento,
      dados,
    },
  });
}
