import { Router } from "express";
import * as manutencoes from "../controllers/manutencoes.controllers.js";
import { autenticar, autorizar } from "../middlewares/auth.middleware.js";

export const rotasManutencoes = Router();

rotasManutencoes.use(autenticar, autorizar("ADMIN", "FUNCIONARIO"));
rotasManutencoes.get("/", manutencoes.listar);
rotasManutencoes.post("/", manutencoes.cadastrar);
rotasManutencoes.patch("/:id/concluir", manutencoes.concluir);
