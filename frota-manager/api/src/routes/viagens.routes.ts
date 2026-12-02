import { Router } from "express";
import * as viagens from "../controllers/viagens.controllers.js";

export const rotasViagens = Router();

rotasViagens.get("/", viagens.listar);
rotasViagens.get("/:id/historico", viagens.historico);
rotasViagens.post("/:id/eventos", viagens.registrarEvento);
rotasViagens.post("/", viagens.agendar);
rotasViagens.patch("/:id/iniciar", viagens.iniciar);
rotasViagens.patch("/:id/concluir", viagens.concluir);
rotasViagens.patch("/:id/cancelar", viagens.cancelar);
