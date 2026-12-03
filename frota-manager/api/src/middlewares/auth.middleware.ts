import type { Request, RequestHandler } from "express";
import { prisma } from "../database/prisma.js";
import { ErroApi } from "../errors/erroApi.js";
import {
  verificarToken,
  type PapelUsuario,
  type PlataformaAcesso,
} from "../utils/jwt.js";

export type UsuarioAutenticado = {
  id: string;
  nome: string;
  cpf: string;
  email: string | null;
  cargo: string;
  role: PapelUsuario;
  plataforma: PlataformaAcesso;
  motoristaId: string | null;
};

declare global {
  namespace Express {
    interface Request {
      usuario?: UsuarioAutenticado;
    }
  }
}

export function obterUsuarioAutenticado(req: Request): UsuarioAutenticado {
  if (!req.usuario) {
    throw new ErroApi(401, "Autenticação obrigatória.");
  }
  return req.usuario;
}

/**
 * Valida o Bearer JWT, confirma que o funcionário permanece ativo no banco
 * e aplica a regra de separação estrita de plataforma (Mobile = Motorista; Web = Admin/Funcionário).
 */
export const autenticar: RequestHandler = async (req, _res, next) => {
  const autorizacao = req.headers.authorization;
  const correspondencia =
    typeof autorizacao === "string" ? /^Bearer\s+(.+)$/i.exec(autorizacao.trim()) : null;

  if (!correspondencia?.[1]) {
    throw new ErroApi(401, "Autenticação obrigatória.");
  }

  const payload = verificarToken(correspondencia[1].trim());

  const funcionario = await prisma.funcionario.findFirst({
    where: { id: payload.sub, ativo: true },
    select: {
      id: true,
      nome: true,
      cpf: true,
      email: true,
      cargo: true,
      role: true,
      motorista: {
        select: {
          id: true,
          ativo: true,
          status: true,
        },
      },
    },
  });

  if (!funcionario) {
    throw new ErroApi(401, "Sessão inválida ou usuário inativo.");
  }

  if (funcionario.role !== payload.role) {
    throw new ErroApi(401, "Permissões alteradas. Faça login novamente.");
  }

  if (funcionario.role === "MOTORISTA" && payload.plataforma !== "MOBILE") {
    throw new ErroApi(403, "Motoristas devem acessar exclusivamente pelo aplicativo mobile.");
  }

  if (funcionario.role !== "MOTORISTA" && payload.plataforma !== "WEB") {
    throw new ErroApi(403, "O aplicativo mobile é exclusivo para motoristas.");
  }

  let motoristaId: string | null = null;
  if (funcionario.role === "MOTORISTA") {
    if (
      !funcionario.motorista ||
      !funcionario.motorista.ativo ||
      funcionario.motorista.status !== "ATIVO" ||
      payload.motoristaId !== funcionario.motorista.id
    ) {
      throw new ErroApi(403, "Cadastro de motorista inativo ou indisponível.");
    }
    motoristaId = funcionario.motorista.id;
  }

  req.usuario = {
    id: funcionario.id,
    nome: funcionario.nome,
    cpf: funcionario.cpf,
    email: funcionario.email,
    cargo: funcionario.cargo,
    role: funcionario.role,
    plataforma: payload.plataforma,
    motoristaId,
  };

  next();
};

/**
 * Garante que o usuário autenticado possua uma das roles permitidas para a rota.
 */
export function autorizar(...rolesPermitidos: PapelUsuario[]): RequestHandler {
  return (req, _res, next) => {
    const usuario = obterUsuarioAutenticado(req);
    if (!rolesPermitidos.includes(usuario.role)) {
      throw new ErroApi(403, "Você não tem permissão para realizar esta operação.");
    }
    next();
  };
}

/**
 * Garante que a requisição foi autenticada na plataforma esperada (WEB ou MOBILE).
 */
export function exigirPlataforma(plataforma: PlataformaAcesso): RequestHandler {
  return (req, _res, next) => {
    const usuario = obterUsuarioAutenticado(req);
    if (usuario.plataforma !== plataforma) {
      throw new ErroApi(
        403,
        plataforma === "MOBILE"
          ? "Operação disponível apenas pelo aplicativo mobile."
          : "Operação disponível apenas pelo painel web.",
      );
    }
    next();
  };
}
