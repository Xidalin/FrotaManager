import type { RequestHandler } from "express";
import { validarAlteracaoSenha, validarLogin } from "../dtos/auth.dto.js";
import { obterUsuarioAutenticado } from "../middlewares/auth.middleware.js";
import * as auth from "../services/auth.services.js";

export const login: RequestHandler = async (req, res) => {
  res.json(await auth.login(validarLogin(req.body)));
};

export const me: RequestHandler = async (req, res) => {
  res.json(await auth.obterPerfil(obterUsuarioAutenticado(req)));
};

export const alterarSenha: RequestHandler = async (req, res) => {
  const usuario = obterUsuarioAutenticado(req);
  await auth.alterarSenha(usuario.id, validarAlteracaoSenha(req.body));
  res.sendStatus(204);
};
