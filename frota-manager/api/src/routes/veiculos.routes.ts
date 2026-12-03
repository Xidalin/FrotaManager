import { Router } from "express";
import * as veiculos from "../controllers/veiculos.controllers.js";
import { autenticar, autorizar } from "../middlewares/auth.middleware.js";

export const rotasVeiculos = Router();

rotasVeiculos.use(autenticar, autorizar("ADMIN", "FUNCIONARIO"));
rotasVeiculos.get("/", veiculos.listar);
rotasVeiculos.post("/", veiculos.cadastrar);
rotasVeiculos.patch("/:id", veiculos.editar);
rotasVeiculos.delete("/:id", veiculos.inativar);
