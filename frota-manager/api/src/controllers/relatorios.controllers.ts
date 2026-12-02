import type { RequestHandler } from "express";
import { validarFiltroRelatorioOperacional } from "../dtos/relatorios.dto.js";
import * as relatorios from "../services/relatorios.services.js";

export const estatisticas: RequestHandler = async (_req, res) => {
  res.json(await relatorios.obterEstatisticas());
};

export const operacional: RequestHandler = async (req, res) => {
  const filtro = validarFiltroRelatorioOperacional(req.query as Record<string, unknown>);
  res.json(await relatorios.gerarRelatorioOperacional(filtro));
};
