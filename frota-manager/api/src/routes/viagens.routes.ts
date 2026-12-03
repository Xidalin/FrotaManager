import { Router } from "express";
import * as viagens from "../controllers/viagens.controllers.js";
import { autenticar, autorizar } from "../middlewares/auth.middleware.js";

export const rotasViagens = Router();

rotasViagens.use(autenticar);
rotasViagens.get("/", autorizar("ADMIN", "FUNCIONARIO", "MOTORISTA"), viagens.listar);
rotasViagens.get("/:id/historico", autorizar("ADMIN", "FUNCIONARIO", "MOTORISTA"), viagens.historico);
rotasViagens.post("/:id/eventos", autorizar("ADMIN", "MOTORISTA"), viagens.registrarEvento);
rotasViagens.post("/", autorizar("ADMIN", "FUNCIONARIO"), viagens.agendar);
rotasViagens.patch("/:id/iniciar", autorizar("ADMIN", "MOTORISTA"), viagens.iniciar);
rotasViagens.patch("/:id/concluir", autorizar("ADMIN", "MOTORISTA"), viagens.concluir);
rotasViagens.patch("/:id/cancelar", autorizar("ADMIN", "FUNCIONARIO"), viagens.cancelar);
