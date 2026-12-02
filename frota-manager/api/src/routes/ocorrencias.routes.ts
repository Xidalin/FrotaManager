import { Router } from "express";
import { lerId } from "../dtos/uuid.js";
import { validarOcorrencia } from "../dtos/ocorrencias.dto.js";
import * as ocorrenciasController from "../controllers/ocorrencias.controllers.js";
import * as viagensService from "../services/viagens.services.js";

export const rotasOcorrencias = Router();

rotasOcorrencias.get("/:id/ocorrencias", ocorrenciasController.listar);

rotasOcorrencias.post("/:id/ocorrencias", async (req, res) => {
  const viagemId = lerId(req.params.id);
  const dados = validarOcorrencia(req.body);
  const registro = await viagensService.registrarOcorrencia(
    viagemId,
    dados.tipo,
    dados.descricao,
  );

  res.status(201).json(registro);
});
