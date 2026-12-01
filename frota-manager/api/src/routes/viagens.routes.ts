import { Router } from "express";
import { lerId } from "../dtos/uuid.js";
import { validarAgendamento, validarOdometro } from "../dtos/viagens.dto.js";
import * as viagens from "../services/viagens.services.js";

export const rotasViagens = Router();
rotasViagens.get("/", async (req, res) => {
  const id = req.query.motoristaId;
  res.json(await viagens.listar(id === undefined ? undefined : lerId(id)));
});
rotasViagens.post("/", async (req, res) => {
  res.status(201).json(await viagens.agendar(validarAgendamento(req.body)));
});
rotasViagens.patch("/:id/iniciar", async (req, res) => {
  res.json(await viagens.mudarEstado(lerId(req.params.id), "iniciar", validarOdometro(req.body?.odometroSaida)));
});
rotasViagens.patch("/:id/concluir", async (req, res) => {
  res.json(await viagens.mudarEstado(lerId(req.params.id), "concluir", validarOdometro(req.body?.odometroChegada)));
});
rotasViagens.patch("/:id/cancelar", async (req, res) => {
  res.json(await viagens.mudarEstado(lerId(req.params.id), "cancelar"));
});
