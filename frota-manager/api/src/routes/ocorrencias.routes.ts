import { Router } from "express";
import * as ocorrencias from "../controllers/ocorrencias.controllers.js";

export const rotasOcorrencias = Router();

rotasOcorrencias.get("/:id/ocorrencias", ocorrencias.listar);
rotasOcorrencias.post("/:id/ocorrencias", ocorrencias.registrar);
