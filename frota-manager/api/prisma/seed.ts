import { pathToFileURL } from "node:url";
import type { PrismaClient } from "../src/generated/prisma/client.js";
import { gerarHashSenha } from "../src/utils/senha.js";

const MANUTENCAO_ATIVA_ID = "00000000-0000-4000-8000-000000000001";
const MANUTENCAO_CONCLUIDA_ID = "00000000-0000-4000-8000-000000000002";

/** Senha padrão usada apenas para facilitar testes e desenvolvimento local. */
export const SENHA_PADRAO_SEED = "123456";

/**
 * Popula dados iniciais do domínio:
 * Veiculo, Funcionario (com roles ADMIN, FUNCIONARIO e MOTORISTA + senhaHash), Motorista e Manutencao.
 * Idempotente: pode ser executado várias vezes sem duplicar registros.
 */
export async function executarSeed(prisma: PrismaClient) {
  const senhaHashPadrao = await gerarHashSenha(SENHA_PADRAO_SEED);

  const veiculosSeed = [
    {
      placa: "ABC1D23",
      marca: "Fiat",
      modelo: "Strada 1.4",
      anoFabricacao: 2022,
      odometroAtual: 42500,
      status: "DISPONIVEL" as const,
    },
    {
      placa: "DEF2E34",
      marca: "Volkswagen",
      modelo: "Saveiro Robust",
      anoFabricacao: 2023,
      odometroAtual: 18300,
      status: "DISPONIVEL" as const,
    },
    {
      placa: "GHI3F45",
      marca: "Chevrolet",
      modelo: "S10 LT",
      anoFabricacao: 2021,
      odometroAtual: 78900,
      status: "EM_MANUTENCAO" as const,
    },
    {
      placa: "JKL4G56",
      marca: "Renault",
      modelo: "Master Furgão",
      anoFabricacao: 2024,
      odometroAtual: 9400,
      status: "DISPONIVEL" as const,
    },
  ];

  const veiculos = new Map<string, number>();
  for (const v of veiculosSeed) {
    const registro = await prisma.veiculo.upsert({
      where: { placa: v.placa },
      update: {},
      create: v,
    });
    veiculos.set(registro.placa, registro.id);
  }

  const funcionariosSeed = [
    {
      nome: "Carlos Gestor da Frota",
      cpf: "00011122233",
      cargo: "Gestor de Frota",
      email: "admin@frotamanager.local",
      role: "ADMIN" as const,
      senhaHash: senhaHashPadrao,
      inicioContrato: new Date("2022-01-10T00:00:00.000Z"),
    },
    {
      nome: "Carlos Eduardo Silva",
      cpf: "11122233344",
      cargo: "Motorista",
      email: "carlos.silva@frotamanager.local",
      role: "MOTORISTA" as const,
      senhaHash: senhaHashPadrao,
      inicioContrato: new Date("2023-03-10T00:00:00.000Z"),
    },
    {
      nome: "Mariana Souza Lima",
      cpf: "22233344455",
      cargo: "Motorista",
      email: "mariana.lima@frotamanager.local",
      role: "MOTORISTA" as const,
      senhaHash: senhaHashPadrao,
      inicioContrato: new Date("2024-01-15T00:00:00.000Z"),
    },
    {
      nome: "João Pedro Alves",
      cpf: "33344455566",
      cargo: "Auxiliar de Logística",
      email: "joao.alves@frotamanager.local",
      role: "FUNCIONARIO" as const,
      senhaHash: senhaHashPadrao,
      inicioContrato: new Date("2025-02-01T00:00:00.000Z"),
    },
  ];

  const funcionarios = new Map<string, string>();
  for (const f of funcionariosSeed) {
    const registro = await prisma.funcionario.upsert({
      where: { cpf: f.cpf },
      update: {
        role: f.role,
        senhaHash: f.senhaHash,
      },
      create: f,
    });
    funcionarios.set(registro.cpf, registro.id);
  }

  const motoristasSeed = [
    {
      cpf: "11122233344",
      cnh: "12345678901",
      categoriaCnh: "D",
    },
    {
      cpf: "22233344455",
      cnh: "98765432109",
      categoriaCnh: "B",
    },
  ];

  for (const m of motoristasSeed) {
    const funcionarioId = funcionarios.get(m.cpf);
    if (!funcionarioId) continue;
    await prisma.motorista.upsert({
      where: { funcionarioId },
      update: {},
      create: {
        funcionarioId,
        cnh: m.cnh,
        categoriaCnh: m.categoriaCnh,
      },
    });
  }

  const veiculoEmManutencaoId = veiculos.get("GHI3F45");
  if (veiculoEmManutencaoId !== undefined) {
    await prisma.manutencao.upsert({
      where: { id: MANUTENCAO_ATIVA_ID },
      update: {},
      create: {
        id: MANUTENCAO_ATIVA_ID,
        veiculoId: veiculoEmManutencaoId,
        tipo: "PREVENTIVA",
        status: "EM_ANDAMENTO",
        dataInicio: new Date("2026-11-28T12:00:00.000Z"),
        previsaoTermino: new Date("2026-12-03T18:00:00.000Z"),
        observacoes: "Revisão periódica de 80.000 km e troca de filtros.",
      },
    });
  }

  const veiculoComHistoricoId = veiculos.get("JKL4G56");
  if (veiculoComHistoricoId !== undefined) {
    await prisma.manutencao.upsert({
      where: { id: MANUTENCAO_CONCLUIDA_ID },
      update: {},
      create: {
        id: MANUTENCAO_CONCLUIDA_ID,
        veiculoId: veiculoComHistoricoId,
        tipo: "CORRETIVA",
        status: "CONCLUIDA",
        dataInicio: new Date("2026-11-10T09:00:00.000Z"),
        previsaoTermino: new Date("2026-11-11T17:00:00.000Z"),
        concluidaEm: new Date("2026-11-11T15:30:00.000Z"),
        observacoes: "Substituição de lâmpada do farol dianteiro.",
      },
    });
  }

  return {
    veiculos: veiculosSeed.length,
    funcionarios: funcionariosSeed.length,
    motoristas: motoristasSeed.length,
    manutencoes: 2,
  };
}

const executadoDiretamente =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (executadoDiretamente) {
  const { prisma } = await import("../src/database/prisma.js");
  try {
    const resumo = await executarSeed(prisma);
    console.log("Seed concluído:", resumo);
  } finally {
    await prisma.$disconnect();
  }
}
