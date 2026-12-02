import { Router } from "express";
import * as motoristas from "../controllers/motoristas.controllers.js";
import { autenticar, autorizar } from "../middlewares/auth.middleware.js";

export const rotasMotoristas = Router();

rotasMotoristas.use(autenticar, autorizar("ADMIN", "FUNCIONARIO"));
rotasMotoristas.get("/", motoristas.listar);
rotasMotoristas.post("/", motoristas.cadastrar);
rotasMotoristas.patch("/:id", motoristas.editar);
rotasMotoristas.delete("/:id", motoristas.inativar);
