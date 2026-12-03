import { pathToFileURL } from "node:url";
import type { PrismaClient } from "../src/generated/prisma/client.js";
import { gerarHashSenha } from "../src/utils/senha.js";

export const SEED_IDS = {
  manutencaoAtiva: "00000000-0000-4000-8000-000000000001",
  manutencaoConcluida: "00000000-0000-4000-8000-000000000002",
  viagemConcluida: "00000000-0000-4000-8000-000000000101",
  viagemAgendada: "00000000-0000-4000-8000-000000000102",
  ocorrenciaDemo: "00000000-0000-4000-8000-000000000201",
  historicoAgendada: "00000000-0000-4000-8000-000000000301",
  historicoIniciada: "00000000-0000-4000-8000-000000000302",
  historicoConcluida: "00000000-0000-4000-8000-000000000303",
} as const;

/**
 * Senha padrão usada em desenvolvimento, testes automatizados e implantações demo
 * quando variáveis SEED_*_PASSWORD não são definidas.
 */
export const SENHA_PADRAO_SEED = "Frota@2026";

export type ModoSeed = "demo" | "prod";

export type OpcoesSeed = {
  modo?: ModoSeed;
  senhaAdmin?: string;
  senhaFuncionario?: string;
  senhaMotorista?: string;
};

function validarSenhaSeed(senha: string, nomeVariavel: string): string {
  const limpa = senha.trim();
  if (limpa.length < 6 || limpa.length > 128) {
    throw new Error(`${nomeVariavel} deve ter entre 6 e 128 caracteres.`);
  }
  return limpa;
}

function resolverModoSeed(opcoes?: OpcoesSeed): ModoSeed {
  if (opcoes?.modo) return opcoes.modo;
  const envModo = process.env["SEED_MODE"]?.trim().toLowerCase();
  if (envModo === "prod" || envModo === "production") return "prod";
  return "demo";
}

function resolverSenhas(opcoes?: OpcoesSeed) {
  const emProducao = process.env["NODE_ENV"] === "production";
  const senhaPadraoEnv = process.env["SEED_DEFAULT_PASSWORD"]?.trim();
  const senhaAdminEnv = opcoes?.senhaAdmin ?? process.env["SEED_ADMIN_PASSWORD"]?.trim() ?? senhaPadraoEnv;

  if (emProducao && !senhaAdminEnv) {
    throw new Error(
      "Em produção (NODE_ENV=production), defina SEED_ADMIN_PASSWORD (ou SEED_DEFAULT_PASSWORD) antes de executar o seed.",
    );
  }

  const senhaAdmin = validarSenhaSeed(senhaAdminEnv ?? SENHA_PADRAO_SEED, "SEED_ADMIN_PASSWORD");
  const senhaFuncionario = validarSenhaSeed(
    opcoes?.senhaFuncionario ??
      process.env["SEED_FUNCIONARIO_PASSWORD"]?.trim() ??
      senhaPadraoEnv ??
      SENHA_PADRAO_SEED,
    "SEED_FUNCIONARIO_PASSWORD",
  );
  const senhaMotorista = validarSenhaSeed(
    opcoes?.senhaMotorista ??
      process.env["SEED_MOTORISTA_PASSWORD"]?.trim() ??
      senhaPadraoEnv ??
      SENHA_PADRAO_SEED,
    "SEED_MOTORISTA_PASSWORD",
  );

  return { senhaAdmin, senhaFuncionario, senhaMotorista };
}

function normalizarCpfEnv(valor: string | undefined, padrao: string): string {
  const limpo = (valor ?? padrao).replace(/\D/g, "");
  if (limpo.length !== 11) {
    throw new Error("SEED_ADMIN_CPF deve conter exatamente 11 dígitos.");
  }
  return limpo;
}

async function upsertFuncionarioPreservandoSenha(
  prisma: PrismaClient,
  dados: {
    nome: string;
    cpf: string;
    cargo: string;
    email: string;
    role: "ADMIN" | "FUNCIONARIO" | "MOTORISTA";
    senhaHash: string;
    inicioContrato: Date;
  },
) {
  const existente = await prisma.funcionario.findUnique({
    where: { cpf: dados.cpf },
    select: { id: true, senhaHash: true },
  });

  if (existente) {
    return prisma.funcionario.update({
      where: { id: existente.id },
      data: {
        role: dados.role,
        ...(existente.senhaHash ? {} : { senhaHash: dados.senhaHash }),
      },
    });
  }

  return prisma.funcionario.create({ data: dados });
}

/**
 * Popula dados iniciais do FrotaManager de forma idempotente e segura para local e nuvem:
 * - Não sobrescreve senhas de usuários já cadastrados (preserva trocas feitas em produção).
 * - Modo "prod" (SEED_MODE=prod): cria apenas o usuário ADMIN inicial.
 * - Modo "demo" (padrão): cria usuários de todos os perfis, veículos, motoristas,
 *   manutenções, viagens (concluída e agendada), ocorrência e histórico para testar todas as rotas.
 */
export async function executarSeed(prisma: PrismaClient, opcoes?: OpcoesSeed) {
  const modo = resolverModoSeed(opcoes);
  const { senhaAdmin, senhaFuncionario, senhaMotorista } = resolverSenhas(opcoes);

  const senhaHashAdmin = await gerarHashSenha(senhaAdmin);

  const adminSeed = {
    nome: process.env["SEED_ADMIN_NOME"]?.trim() || "Carlos Gestor da Frota",
    cpf: normalizarCpfEnv(process.env["SEED_ADMIN_CPF"], "00011122233"),
    cargo: process.env["SEED_ADMIN_CARGO"]?.trim() || "Gestor de Frota",
    email: process.env["SEED_ADMIN_EMAIL"]?.trim().toLowerCase() || "admin@frotamanager.com",
    role: "ADMIN" as const,
    senhaHash: senhaHashAdmin,
    inicioContrato: new Date("2022-01-10T00:00:00.000Z"),
  };

  const adminRegistro = await upsertFuncionarioPreservandoSenha(prisma, adminSeed);

  if (modo === "prod") {
    return {
      modo,
      veiculos: 0,
      funcionarios: 1,
      motoristas: 0,
      manutencoes: 0,
      viagens: 0,
      ocorrencias: 0,
      historicoViagens: 0,
    };
  }

  const [senhaHashFuncionario, senhaHashMotorista] = await Promise.all([
    gerarHashSenha(senhaFuncionario),
    gerarHashSenha(senhaMotorista),
  ]);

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

  const funcionariosExtras = [
    {
      nome: "Carlos Eduardo Silva",
      cpf: "11122233344",
      cargo: "Motorista",
      email: "carlos.silva@frotamanager.com",
      role: "MOTORISTA" as const,
      senhaHash: senhaHashMotorista,
      inicioContrato: new Date("2023-03-10T00:00:00.000Z"),
    },
    {
      nome: "Mariana Souza Lima",
      cpf: "22233344455",
      cargo: "Motorista",
      email: "mariana.lima@frotamanager.com",
      role: "MOTORISTA" as const,
      senhaHash: senhaHashMotorista,
      inicioContrato: new Date("2024-01-15T00:00:00.000Z"),
    },
    {
      nome: "João Pedro Alves",
      cpf: "33344455566",
      cargo: "Auxiliar de Logística",
      email: "joao.alves@frotamanager.com",
      role: "FUNCIONARIO" as const,
      senhaHash: senhaHashFuncionario,
      inicioContrato: new Date("2025-02-01T00:00:00.000Z"),
    },
  ];

  const funcionarios = new Map<string, string>([[adminRegistro.cpf, adminRegistro.id]]);
  for (const f of funcionariosExtras) {
    const registro = await upsertFuncionarioPreservandoSenha(prisma, f);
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

  const motoristas = new Map<string, string>();
  for (const m of motoristasSeed) {
    const funcionarioId = funcionarios.get(m.cpf);
    if (!funcionarioId) continue;
    const registro = await prisma.motorista.upsert({
      where: { funcionarioId },
      update: {},
      create: {
        funcionarioId,
        cnh: m.cnh,
        categoriaCnh: m.categoriaCnh,
      },
    });
    motoristas.set(m.cpf, registro.id);
  }

  const veiculoEmManutencaoId = veiculos.get("GHI3F45");
  if (veiculoEmManutencaoId !== undefined) {
    await prisma.manutencao.upsert({
      where: { id: SEED_IDS.manutencaoAtiva },
      update: {},
      create: {
        id: SEED_IDS.manutencaoAtiva,
        veiculoId: veiculoEmManutencaoId,
        tipo: "PREVENTIVA",
        status: "EM_ANDAMENTO",
        dataInicio: new Date("2026-11-28T12:00:00.000Z"),
        previsaoTermino: new Date("2026-12-03T18:00:00.000Z"),
        observacoes: "Revisão periódica de 80.000 km e troca de filtros.",
      },
    });
  }

  const veiculoMasterId = veiculos.get("JKL4G56");
  if (veiculoMasterId !== undefined) {
    await prisma.manutencao.upsert({
      where: { id: SEED_IDS.manutencaoConcluida },
      update: {},
      create: {
        id: SEED_IDS.manutencaoConcluida,
        veiculoId: veiculoMasterId,
        tipo: "CORRETIVA",
        status: "CONCLUIDA",
        dataInicio: new Date("2026-11-10T09:00:00.000Z"),
        previsaoTermino: new Date("2026-11-11T17:00:00.000Z"),
        concluidaEm: new Date("2026-11-11T15:30:00.000Z"),
        observacoes: "Substituição de lâmpada do farol dianteiro.",
      },
    });
  }

  const motoristaCarlosId = motoristas.get("11122233344");
  const motoristaMarianaId = motoristas.get("22233344455");
  const veiculoSaveiroId = veiculos.get("DEF2E34");

  let viagensCriadas = 0;
  let ocorrenciasCriadas = 0;
  let historicosCriados = 0;

  if (veiculoMasterId !== undefined && motoristaCarlosId !== undefined) {
    await prisma.viagem.upsert({
      where: { id: SEED_IDS.viagemConcluida },
      update: {},
      create: {
        id: SEED_IDS.viagemConcluida,
        veiculoId: veiculoMasterId,
        motoristaId: motoristaCarlosId,
        origem: "Palmas - TO",
        destino: "Paraíso do Tocantins - TO",
        dataSaida: new Date("2026-11-20T11:00:00.000Z"),
        previsaoChegada: new Date("2026-11-20T14:00:00.000Z"),
        chegadaReal: new Date("2026-11-20T13:45:00.000Z"),
        odometroSaida: 9200,
        odometroChegada: 9400,
        status: "CONCLUIDA",
      },
    });
    viagensCriadas += 1;

    await prisma.ocorrencia.upsert({
      where: { id: SEED_IDS.ocorrenciaDemo },
      update: {},
      create: {
        id: SEED_IDS.ocorrenciaDemo,
        viagemId: SEED_IDS.viagemConcluida,
        tipo: "Trânsito",
        descricao: "Retenção temporária na BR-153 por obra na pista (15 minutos).",
        criadoEm: new Date("2026-11-20T12:15:00.000Z"),
      },
    });
    ocorrenciasCriadas += 1;

    const eventosHistorico = [
      {
        id: SEED_IDS.historicoAgendada,
        evento: "AGENDADA",
        criadoEm: new Date("2026-11-19T18:00:00.000Z"),
        dados: {
          viagem: {
            id: SEED_IDS.viagemConcluida,
            veiculoId: veiculoMasterId,
            motoristaId: motoristaCarlosId,
            origem: "Palmas - TO",
            destino: "Paraíso do Tocantins - TO",
            status: "AGENDADA",
          },
          detalhes: {},
          autor: { id: adminRegistro.id, role: "ADMIN" },
        },
      },
      {
        id: SEED_IDS.historicoIniciada,
        evento: "INICIADA",
        criadoEm: new Date("2026-11-20T11:00:00.000Z"),
        dados: {
          viagem: {
            id: SEED_IDS.viagemConcluida,
            veiculoId: veiculoMasterId,
            motoristaId: motoristaCarlosId,
            odometroSaida: 9200,
            status: "EM_ANDAMENTO",
          },
          detalhes: {},
          autor: { id: funcionarios.get("11122233344") ?? adminRegistro.id, role: "MOTORISTA" },
        },
      },
      {
        id: SEED_IDS.historicoConcluida,
        evento: "CONCLUIDA",
        criadoEm: new Date("2026-11-20T13:45:00.000Z"),
        dados: {
          viagem: {
            id: SEED_IDS.viagemConcluida,
            veiculoId: veiculoMasterId,
            motoristaId: motoristaCarlosId,
            odometroSaida: 9200,
            odometroChegada: 9400,
            status: "CONCLUIDA",
          },
          detalhes: {},
          autor: { id: funcionarios.get("11122233344") ?? adminRegistro.id, role: "MOTORISTA" },
        },
      },
    ];

    for (const h of eventosHistorico) {
      await prisma.historicoViagem.upsert({
        where: { id: h.id },
        update: {},
        create: {
          id: h.id,
          viagemId: SEED_IDS.viagemConcluida,
          evento: h.evento,
          dados: h.dados,
          criadoEm: h.criadoEm,
        },
      });
      historicosCriados += 1;
    }
  }

  if (veiculoSaveiroId !== undefined && motoristaMarianaId !== undefined) {
    await prisma.viagem.upsert({
      where: { id: SEED_IDS.viagemAgendada },
      update: {},
      create: {
        id: SEED_IDS.viagemAgendada,
        veiculoId: veiculoSaveiroId,
        motoristaId: motoristaMarianaId,
        origem: "Palmas - TO",
        destino: "Porto Nacional - TO",
        dataSaida: new Date("2026-12-20T11:00:00.000Z"),
        previsaoChegada: new Date("2026-12-20T13:00:00.000Z"),
        status: "AGENDADA",
      },
    });
    viagensCriadas += 1;
  }

  return {
    modo,
    veiculos: veiculosSeed.length,
    funcionarios: funcionariosExtras.length + 1,
    motoristas: motoristasSeed.length,
    manutencoes: 2,
    viagens: viagensCriadas,
    ocorrencias: ocorrenciasCriadas,
    historicoViagens: historicosCriados,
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
