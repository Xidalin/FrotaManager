import { Router } from "express";
import * as funcionarios from "../controllers/funcionarios.controllers.js";
import { autenticar, autorizar } from "../middlewares/auth.middleware.js";

export const rotasFuncionarios = Router();

rotasFuncionarios.use(autenticar);
rotasFuncionarios.get("/", autorizar("ADMIN", "FUNCIONARIO"), funcionarios.listar);
rotasFuncionarios.post("/", autorizar("ADMIN"), funcionarios.cadastrar);
rotasFuncionarios.patch("/:id", autorizar("ADMIN"), funcionarios.editar);
rotasFuncionarios.delete("/:id", autorizar("ADMIN"), funcionarios.inativar);
