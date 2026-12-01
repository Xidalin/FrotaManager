import { ErroApi } from "../errors/erroApi.js";
import { lerId } from "./uuid.js";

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

export function validarAgendamento(body: Record<string, unknown> | undefined) {
  const veiculoId = body?.veiculoId;
  if (typeof veiculoId !== "number" || !Number.isInteger(veiculoId) || veiculoId < 1 || veiculoId > 2147483647)
    throw new ErroApi(400, "Veículo inválido.");
  const dataSaida = instante(body?.dataSaida);
  const previsaoChegada = instante(body?.previsaoChegada);
  if (previsaoChegada <= dataSaida) throw new ErroApi(400, "A chegada deve ser posterior à saída.");
  return { veiculoId, motoristaId: lerId(body?.motoristaId), origem: local(body?.origem),
    destino: local(body?.destino), dataSaida, previsaoChegada };
}

export function validarOdometro(valor: unknown) {
  if (typeof valor !== "number" || !Number.isFinite(valor) || valor < 0 || valor > 99999999.99 ||
      Number(valor.toFixed(2)) !== valor)
    throw new ErroApi(400, "Informe um odômetro válido com até duas casas decimais.");
  return valor;
}
