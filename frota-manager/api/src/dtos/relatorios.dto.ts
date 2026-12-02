import { ErroApi } from "../errors/erroApi.js";

const REGEX_DATA_SIMPLES = /^\d{4}-\d{2}-\d{2}$/;
const REGEX_ISO_COMPLETA =
  /^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
const REGEX_PLACA = /^[A-Z]{3}-?\d[A-Z0-9]\d{2}$/;

export type FiltroRelatorioOperacional = {
  dataInicio?: Date;
  dataFim?: Date;
  veiculoId?: number;
  placa?: string;
};

function lerDataFiltro(valor: unknown, fimDoDia: boolean, rotulo: string): Date {
  if (typeof valor !== "string" || !valor.trim()) {
    throw new ErroApi(400, `${rotulo} inválida.`);
  }

  const texto = valor.trim();
  if (REGEX_DATA_SIMPLES.test(texto)) {
    const sufixo = fimDoDia ? "T23:59:59.999Z" : "T00:00:00.000Z";
    const data = new Date(`${texto}${sufixo}`);
    if (Number.isNaN(data.getTime()) || data.toISOString().slice(0, 10) !== texto) {
      throw new ErroApi(400, `${rotulo} inválida.`);
    }
    return data;
  }

  if (!REGEX_ISO_COMPLETA.test(texto)) {
    throw new ErroApi(
      400,
      `${rotulo} inválida. Use o formato AAAA-MM-DD ou ISO 8601 com fuso horário.`,
    );
  }

  const dia = texto.slice(0, 10);
  const data = new Date(texto);
  const calendario = new Date(`${dia}T00:00:00.000Z`);
  if (
    Number.isNaN(data.getTime()) ||
    Number.isNaN(calendario.getTime()) ||
    calendario.toISOString().slice(0, 10) !== dia
  ) {
    throw new ErroApi(400, `${rotulo} inválida.`);
  }
  return data;
}

export function validarFiltroRelatorioOperacional(
  query: Record<string, unknown>,
): FiltroRelatorioOperacional {
  const permitidos = new Set(["dataInicio", "dataFim", "veiculoId", "placa"]);
  for (const campo of Object.keys(query)) {
    if (!permitidos.has(campo)) {
      throw new ErroApi(400, `Parâmetro desconhecido: ${campo}`);
    }
  }

  const filtro: FiltroRelatorioOperacional = {};

  if (query["dataInicio"] !== undefined) {
    filtro.dataInicio = lerDataFiltro(query["dataInicio"], false, "Data inicial");
  }

  if (query["dataFim"] !== undefined) {
    filtro.dataFim = lerDataFiltro(query["dataFim"], true, "Data final");
  }

  if (filtro.dataInicio && filtro.dataFim && filtro.dataFim < filtro.dataInicio) {
    throw new ErroApi(400, "A data final deve ser igual ou posterior à data inicial.");
  }

  if (query["veiculoId"] !== undefined) {
    const bruto = query["veiculoId"];
    if (typeof bruto !== "string" || !/^\d+$/.test(bruto.trim())) {
      throw new ErroApi(400, "Veículo inválido.");
    }
    const id = Number(bruto.trim());
    if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
      throw new ErroApi(400, "Veículo inválido.");
    }
    filtro.veiculoId = id;
  }

  if (query["placa"] !== undefined) {
    const placaBruta =
      typeof query["placa"] === "string" ? query["placa"].trim().toUpperCase() : "";
    if (!REGEX_PLACA.test(placaBruta)) {
      throw new ErroApi(400, "Placa inválida.");
    }
    filtro.placa = placaBruta.replace("-", "");
  }

  return filtro;
}
