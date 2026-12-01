import { Router } from "express";
import { ErroApi } from "../errors/erroApi.js";
import { lerId } from "../dtos/uuid.js";
import { validarAgendamento, validarOdometro } from "../dtos/viagens.dto.js";
import * as viagens from "../services/viagens.services.js";

export const rotasViagens = Router();

rotasViagens.get("/", async (req, res) => {
  const id = req.query.motoristaId;
  res.json(id === undefined ? await viagens.listar() : await viagens.listar(lerId(id)));
});

rotasViagens.get("/:id/historico", async (req, res) => {
  res.json(await viagens.historico(lerId(req.params.id)));
});

rotasViagens.post("/:id/eventos", async (req, res) => {
  const body = req.body ?? {};
  const evento = body.evento;

  if (evento !== "PARADA_REGISTRADA" && evento !== "VIAGEM_RETOMADA") {
    throw new ErroApi(
      400,
      "Evento deve ser PARADA_REGISTRADA ou VIAGEM_RETOMADA.",
    );
  }

  const detalhes: Record<string, string> = {};

  if (body.local !== undefined) {
    if (
      typeof body.local !== "string" ||
      !body.local.trim() ||
      body.local.trim().length > 200
    ) {
      throw new ErroApi(400, "Local deve ser um texto de até 200 caracteres.");
    }
    detalhes.local = body.local.trim();
  }

  if (body.observacao !== undefined) {
    if (
      typeof body.observacao !== "string" ||
      !body.observacao.trim() ||
      body.observacao.trim().length > 500
    ) {
      throw new ErroApi(
        400,
        "Observação deve ser um texto de até 500 caracteres.",
      );
    }
    detalhes.observacao = body.observacao.trim();
  }

  const registro = await viagens.registrarEventoManual(
    lerId(req.params.id),
    evento,
    detalhes,
  );

  res.status(201).json(registro);
});

rotasViagens.post("/", async (req, res) => {
  res.status(201).json(await viagens.agendar(validarAgendamento(req.body)));
});

rotasViagens.patch("/:id/iniciar", async (req, res) => {
  res.json(
    await viagens.mudarEstado(
      lerId(req.params.id),
      "iniciar",
      validarOdometro(req.body?.odometroSaida),
    ),
  );
});

rotasViagens.patch("/:id/concluir", async (req, res) => {
  res.json(
    await viagens.mudarEstado(
      lerId(req.params.id),
      "concluir",
      validarOdometro(req.body?.odometroChegada),
    ),
  );
});

rotasViagens.patch("/:id/cancelar", async (req, res) => {
  res.json(await viagens.mudarEstado(lerId(req.params.id), "cancelar"));
});