import type { RequestHandler } from "express";
import { lerId } from "../dtos/uuid.js";
import { validarOcorrencia } from "../dtos/ocorrencias.dto.js";
import { obterUsuarioAutenticado } from "../middlewares/auth.middleware.js";
import * as ocorrencias from "../services/ocorrencias.services.js";

export const listarTodas: RequestHandler = async (_req, res) => {
  res.json(await ocorrencias.listarTodas());
};

export const listar: RequestHandler = async (req, res) => {
  res.json(await ocorrencias.listarPorViagem(lerId(req.params.id), obterUsuarioAutenticado(req)));
};

export const registrar: RequestHandler = async (req, res) => {
  res
    .status(201)
    .json(
      await ocorrencias.registrar(
        lerId(req.params.id),
        validarOcorrencia(req.body),
        obterUsuarioAutenticado(req),
      ),
    );
};
