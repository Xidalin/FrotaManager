import { ErroApi } from "../errors/erroApi.js";
import { lerId } from "./uuid.js";

export type AgendamentoViagem = {
  veiculoId: number;
  motoristaId: string;
  origem: string;
  destino: string;
  dataSaida: Date;
  previsaoChegada: Date;
};

function local(valor: unknown) {
  if (typeof valor !== "string" || !valor.trim() || valor.trim().length > 200)
    throw new ErroApi(400, "Informe origem e destino com até 200 caracteres.");
  return valor.trim();
}

function instante(valor: unknown) {
  if (typeof valor !== "string" ||
      !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(valor))
    throw new ErroApi(400, "Informe data e hora ISO com fuso horário.");
  const dia = valor.slice(0, 10);
  const data = new Date(valor);
  const calendario = new Date(dia);
  if (!Number.isFinite(+data) || !Number.isFinite(+calendario) || calendario.toISOString().slice(0, 10) !== dia)
    throw new ErroApi(400, "Data inválida.");
  return data;
}

export function validarAgendamento(body: unknown): AgendamentoViagem {
  const dados = body && typeof body === "object" && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : undefined;
  const veiculoId = dados?.veiculoId;
  if (typeof veiculoId !== "number" || !Number.isInteger(veiculoId) || veiculoId < 1 || veiculoId > 2147483647)
    throw new ErroApi(400, "Veículo inválido.");
  const dataSaida = instante(dados?.dataSaida);
  const previsaoChegada = instante(dados?.previsaoChegada);
  if (previsaoChegada <= dataSaida) throw new ErroApi(400, "A chegada deve ser posterior à saída.");
  return { veiculoId, motoristaId: lerId(dados?.motoristaId), origem: local(dados?.origem),
    destino: local(dados?.destino), dataSaida, previsaoChegada };
}

export function validarOdometro(valor: unknown) {
  if (typeof valor !== "number" || !Number.isFinite(valor) || valor < 0 || valor > 99999999.99 ||
      Number(valor.toFixed(2)) !== valor)
    throw new ErroApi(400, "Informe um odômetro válido com até duas casas decimais.");
  return valor;
}

export type EventoManual = "PARADA_REGISTRADA" | "VIAGEM_RETOMADA";

export type CadastroEventoManual = {
  evento: EventoManual;
  detalhes: Record<string, string>;
};

export function validarEventoManual(body: unknown): CadastroEventoManual {
  const dados =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : undefined;
  const evento = dados?.evento;

  if (evento !== "PARADA_REGISTRADA" && evento !== "VIAGEM_RETOMADA") {
    throw new ErroApi(
      400,
      "Evento deve ser PARADA_REGISTRADA ou VIAGEM_RETOMADA.",
    );
  }

  const detalhes: Record<string, string> = {};

  if (dados?.local !== undefined) {
    if (
      typeof dados.local !== "string" ||
      !dados.local.trim() ||
      dados.local.trim().length > 200
    ) {
      throw new ErroApi(400, "Local deve ser um texto de até 200 caracteres.");
    }
    detalhes.local = dados.local.trim();
  }

  if (dados?.observacao !== undefined) {
    if (
      typeof dados.observacao !== "string" ||
      !dados.observacao.trim() ||
      dados.observacao.trim().length > 500
    ) {
      throw new ErroApi(
        400,
        "Observação deve ser um texto de até 500 caracteres.",
      );
    }
    detalhes.observacao = dados.observacao.trim();
  }

  return { evento, detalhes };
}
