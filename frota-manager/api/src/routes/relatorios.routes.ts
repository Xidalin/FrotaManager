import { Router } from "express";
import * as relatorios from "../controllers/relatorios.controllers.js";
import { autenticar, autorizar } from "../middlewares/auth.middleware.js";

export const rotasRelatorios = Router();

rotasRelatorios.use(autenticar);
// Estatísticas gerais (dashboard): acessível para ADMIN e FUNCIONARIO.
rotasRelatorios.get("/estatisticas", autorizar("ADMIN", "FUNCIONARIO"), relatorios.estatisticas);
// Relatório operacional geral (RF-03): exclusivo para ADMIN.
rotasRelatorios.get("/operacional", autorizar("ADMIN"), relatorios.operacional);
