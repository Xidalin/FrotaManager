import { Router } from "express";
import { ErroApi } from "../errors/erroApi.js";
import { lerId } from "../dtos/uuid.js";
import * as viagensController from "../controllers/viagens.controllers.js";
import * as viagensService from "../services/viagens.services.js";

export const rotasViagens = Router();

rotasViagens.get("/", viagensController.listar);

rotasViagens.get("/:id/historico", async (req, res) => {
  res.json(await viagensService.historico(lerId(req.params.id)));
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

  const registro = await viagensService.registrarEventoManual(
    lerId(req.params.id),
    evento,
    detalhes,
  );

  res.status(201).json(registro);
});

rotasViagens.post("/", viagensController.agendar);
rotasViagens.patch("/:id/iniciar", viagensController.iniciar);
rotasViagens.patch("/:id/concluir", viagensController.concluir);
rotasViagens.patch("/:id/cancelar", viagensController.cancelar);
