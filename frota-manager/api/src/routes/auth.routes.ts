import { Router } from "express";
import * as auth from "../controllers/auth.controllers.js";
import { autenticar } from "../middlewares/auth.middleware.js";
import { limitarTentativasLogin } from "../middlewares/rateLimit.middleware.js";

export const rotasAuth = Router();

rotasAuth.post("/login", limitarTentativasLogin, auth.login);
rotasAuth.get("/me", autenticar, auth.me);
rotasAuth.patch("/senha", autenticar, auth.alterarSenha);
