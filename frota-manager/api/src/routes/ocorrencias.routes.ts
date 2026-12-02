import { Router } from "express";
import * as ocorrencias from "../controllers/ocorrencias.controllers.js";
import { autenticar, autorizar } from "../middlewares/auth.middleware.js";

export const rotasOcorrencias = Router();

rotasOcorrencias.use(autenticar);
rotasOcorrencias.get(
  "/:id/ocorrencias",
  autorizar("ADMIN", "FUNCIONARIO", "MOTORISTA"),
  ocorrencias.listar,
);
rotasOcorrencias.post(
  "/:id/ocorrencias",
  autorizar("ADMIN", "MOTORISTA"),
  ocorrencias.registrar,
);

export const rotasOcorrenciasGerais = Router();

rotasOcorrenciasGerais.use(autenticar);
rotasOcorrenciasGerais.get("/", autorizar("ADMIN", "FUNCIONARIO"), ocorrencias.listarTodas);
