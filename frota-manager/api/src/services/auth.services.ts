import { prisma } from "../database/prisma.js";
import type { DadosAlteracaoSenha, DadosLogin } from "../dtos/auth.dto.js";
import { ErroApi } from "../errors/erroApi.js";
import type { UsuarioAutenticado } from "../middlewares/auth.middleware.js";
import { gerarToken } from "../utils/jwt.js";
import { gerarHashSenha, verificarSenha } from "../utils/senha.js";

export async function login(dados: DadosLogin) {
  const filtro =
    dados.tipoIdentificador === "CPF"
      ? { cpf: dados.identificador, ativo: true }
      : { email: { equals: dados.identificador, mode: "insensitive" as const }, ativo: true };

  const funcionario = await prisma.funcionario.findFirst({
    where: filtro,
    select: {
      id: true,
      nome: true,
      cpf: true,
      email: true,
      cargo: true,
      role: true,
      senhaHash: true,
      motorista: {
        select: {
          id: true,
          cnh: true,
          categoriaCnh: true,
          status: true,
          ativo: true,
        },
      },
    },
  });

  const senhaValida =
    funcionario !== null && (await verificarSenha(dados.senha, funcionario.senhaHash));

  if (!funcionario || !senhaValida) {
    throw new ErroApi(401, "CPF/e-mail ou senha inválidos.");
  }

  if (dados.plataforma === "MOBILE" && funcionario.role !== "MOTORISTA") {
    throw new ErroApi(403, "O aplicativo mobile é exclusivo para motoristas.");
  }

  if (dados.plataforma === "WEB" && funcionario.role === "MOTORISTA") {
    throw new ErroApi(403, "Motoristas devem acessar exclusivamente pelo aplicativo mobile.");
  }

  let motoristaId: string | null = null;
  if (funcionario.role === "MOTORISTA") {
    if (
      !funcionario.motorista ||
      !funcionario.motorista.ativo ||
      funcionario.motorista.status !== "ATIVO"
    ) {
      throw new ErroApi(403, "Cadastro de motorista inativo ou incompleto.");
    }
    motoristaId = funcionario.motorista.id;
  }

  const { token, expiraEm } = gerarToken({
    sub: funcionario.id,
    role: funcionario.role,
    plataforma: dados.plataforma,
    ...(motoristaId === null ? {} : { motoristaId }),
  });

  return {
    token,
    tipo: "Bearer" as const,
    expiraEm,
    usuario: {
      id: funcionario.id,
      nome: funcionario.nome,
      cpf: funcionario.cpf,
      email: funcionario.email,
      cargo: funcionario.cargo,
      role: funcionario.role,
      plataforma: dados.plataforma,
      motoristaId,
    },
  };
}

export async function obterPerfil(usuario: UsuarioAutenticado) {
  const funcionario = await prisma.funcionario.findFirst({
    where: { id: usuario.id, ativo: true },
    select: {
      id: true,
      nome: true,
      cpf: true,
      email: true,
      cargo: true,
      role: true,
      inicioContrato: true,
      criadoEm: true,
      motorista: {
        select: {
          id: true,
          cnh: true,
          categoriaCnh: true,
          status: true,
          ativo: true,
        },
      },
    },
  });

  if (!funcionario) {
    throw new ErroApi(404, "Usuário não encontrado.");
  }

  return {
    id: funcionario.id,
    nome: funcionario.nome,
    cpf: funcionario.cpf,
    email: funcionario.email,
    cargo: funcionario.cargo,
    role: funcionario.role,
    plataforma: usuario.plataforma,
    inicioContrato: funcionario.inicioContrato,
    criadoEm: funcionario.criadoEm,
    motoristaId: funcionario.motorista?.ativo ? funcionario.motorista.id : null,
    motorista: funcionario.motorista?.ativo
      ? {
          id: funcionario.motorista.id,
          cnh: funcionario.motorista.cnh,
          categoriaCnh: funcionario.motorista.categoriaCnh,
          status: funcionario.motorista.status,
        }
      : null,
  };
}

export async function alterarSenha(usuarioId: string, dados: DadosAlteracaoSenha) {
  const funcionario = await prisma.funcionario.findFirst({
    where: { id: usuarioId, ativo: true },
    select: { id: true, senhaHash: true },
  });

  if (!funcionario) {
    throw new ErroApi(404, "Usuário não encontrado.");
  }

  const senhaAtualValida = await verificarSenha(dados.senhaAtual, funcionario.senhaHash);
  if (!senhaAtualValida) {
    throw new ErroApi(401, "Senha atual incorreta.");
  }

  const novoHash = await gerarHashSenha(dados.novaSenha);
  await prisma.funcionario.update({
    where: { id: funcionario.id },
    data: { senhaHash: novoHash },
  });
}
