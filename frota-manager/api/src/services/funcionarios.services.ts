import { prisma } from "../database/prisma.js";
import type { Cadastro } from "../dtos/funcionarios.dto.js";
import { ErroApi } from "../errors/erroApi.js";
import type { UsuarioAutenticado } from "../middlewares/auth.middleware.js";
import type { PapelUsuario } from "../utils/jwt.js";
import { gerarHashSenha } from "../utils/senha.js";

const selecaoFuncionario = {
  id: true,
  nome: true,
  cpf: true,
  cargo: true,
  email: true,
  role: true,
  inicioContrato: true,
  ativo: true,
  criadoEm: true,
  atualizadoEm: true,
  motorista: { select: { id: true, ativo: true } },
} as const;

function paraResposta(funcionario: {
  id: string;
  nome: string;
  cpf: string;
  cargo: string;
  email: string | null;
  role: PapelUsuario;
  inicioContrato: Date;
  ativo: boolean;
  criadoEm: Date;
  atualizadoEm: Date;
  motorista?: { id: string; ativo: boolean } | null;
}) {
  return {
    id: funcionario.id,
    nome: funcionario.nome,
    cpf: funcionario.cpf,
    cargo: funcionario.cargo,
    email: funcionario.email,
    role: funcionario.role,
    inicioContrato: funcionario.inicioContrato,
    ativo: funcionario.ativo,
    criadoEm: funcionario.criadoEm,
    atualizadoEm: funcionario.atualizadoEm,
    possuiMotorista: Boolean(funcionario.motorista),
  };
}

export async function listar() {
  const funcionarios = await prisma.funcionario.findMany({
    where: { ativo: true },
    select: selecaoFuncionario,
    orderBy: { id: "asc" },
  });
  return funcionarios.map(paraResposta);
}

export async function cadastrar(data: Cadastro) {
  const senhaHash = await gerarHashSenha(data.senha);
  const funcionario = await prisma.funcionario.create({
    data: {
      nome: data.nome,
      cpf: data.cpf,
      cargo: data.cargo,
      ...(data.email === undefined ? {} : { email: data.email }),
      senhaHash,
      role: data.role ?? "FUNCIONARIO",
      inicioContrato: data.inicioContrato,
    },
    select: selecaoFuncionario,
  });
  return paraResposta(funcionario);
}

export async function editar(
  id: string,
  data: Partial<Cadastro>,
  ator?: UsuarioAutenticado,
) {
  const senhaHash = data.senha === undefined ? undefined : await gerarHashSenha(data.senha);

  const atualizado = await prisma.$transaction(async tx => {
    const atual = await tx.funcionario.findFirst({
      where: { id, ativo: true },
      select: {
        id: true,
        role: true,
        motorista: { select: { id: true, ativo: true } },
      },
    });

    if (!atual) {
      throw new ErroApi(404, "Funcionário não encontrado.");
    }

    if (data.role !== undefined && data.role !== atual.role) {
      if (atual.role === "ADMIN" && data.role !== "ADMIN") {
        if (ator && ator.id === id) {
          throw new ErroApi(409, "Não é possível remover a própria permissão de administrador.");
        }
        const outrosAdmins = await tx.funcionario.count({
          where: { ativo: true, role: "ADMIN", id: { not: id } },
        });
        if (outrosAdmins === 0) {
          throw new ErroApi(409, "Não é possível remover a permissão do único administrador ativo.");
        }
      }

      if (atual.motorista?.ativo && data.role !== "MOTORISTA") {
        throw new ErroApi(
          409,
          "Inative o cadastro de motorista antes de alterar a role deste funcionário.",
        );
      }
    }

    return tx.funcionario.update({
      where: { id },
      data: {
        ...(data.nome === undefined ? {} : { nome: data.nome }),
        ...(data.cpf === undefined ? {} : { cpf: data.cpf }),
        ...(data.cargo === undefined ? {} : { cargo: data.cargo }),
        ...(data.email === undefined ? {} : { email: data.email }),
        ...(senhaHash === undefined ? {} : { senhaHash }),
        ...(data.role === undefined ? {} : { role: data.role }),
        ...(data.inicioContrato === undefined ? {} : { inicioContrato: data.inicioContrato }),
      },
      select: selecaoFuncionario,
    });
  });

  return paraResposta(atualizado);
}

export async function inativar(id: string, ator?: UsuarioAutenticado) {
  if (ator && ator.id === id) {
    throw new ErroApi(409, "Não é possível inativar o próprio usuário administrador.");
  }

  await prisma.$transaction(async tx => {
    const atual = await tx.funcionario.findFirst({
      where: { id, ativo: true },
      select: { id: true, role: true },
    });

    if (!atual) {
      throw new ErroApi(404, "Funcionário não encontrado.");
    }

    if (atual.role === "ADMIN") {
      const outrosAdmins = await tx.funcionario.count({
        where: { ativo: true, role: "ADMIN", id: { not: id } },
      });
      if (outrosAdmins === 0) {
        throw new ErroApi(409, "Não é possível inativar o único administrador ativo.");
      }
    }

    await tx.funcionario.update({
      where: { id },
      data: { ativo: false },
    });

    await tx.motorista.updateMany({
      where: { funcionarioId: id, ativo: true },
      data: { ativo: false, status: "INATIVO" },
    });
  });
}
