import type { RequestHandler } from "express";
import { lerId } from "../dtos/uuid.js";
import {
  validarAgendamento,
  validarEventoManual,
  validarOdometro,
} from "../dtos/viagens.dto.js";
import { obterUsuarioAutenticado } from "../middlewares/auth.middleware.js";
import * as viagens from "../services/viagens.services.js";

export const listar: RequestHandler = async (req, res) => {
  const usuario = obterUsuarioAutenticado(req);
  const id = usuario.role === "MOTORISTA" ? undefined : req.query.motoristaId;
  res.json(await viagens.listar(usuario, id === undefined ? undefined : lerId(id)));
};

export const historico: RequestHandler = async (req, res) => {
  res.json(await viagens.historico(lerId(req.params.id), obterUsuarioAutenticado(req)));
};

export const registrarEvento: RequestHandler = async (req, res) => {
  res
    .status(201)
    .json(
      await viagens.registrarEventoManual(
        lerId(req.params.id),
        validarEventoManual(req.body),
        obterUsuarioAutenticado(req),
      ),
    );
};

export const agendar: RequestHandler = async (req, res) => {
  res
    .status(201)
    .json(await viagens.agendar(validarAgendamento(req.body), obterUsuarioAutenticado(req)));
};

export const iniciar: RequestHandler = async (req, res) => {
  res.json(
    await viagens.iniciar(
      lerId(req.params.id),
      validarOdometro(req.body?.odometroSaida),
      obterUsuarioAutenticado(req),
    ),
  );
};

export const concluir: RequestHandler = async (req, res) => {
  res.json(
    await viagens.concluir(
      lerId(req.params.id),
      validarOdometro(req.body?.odometroChegada),
      obterUsuarioAutenticado(req),
    ),
  );
};

export const cancelar: RequestHandler = async (req, res) => {
  res.json(await viagens.cancelar(lerId(req.params.id), obterUsuarioAutenticado(req)));
};
