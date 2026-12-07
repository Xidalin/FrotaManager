import express, { type ErrorRequestHandler } from "express";
import cors from "cors";
import { prisma } from "./database/prisma.js";
import { ErroApi } from "./errors/erroApi.js";
import { Prisma } from "./generated/prisma/client.js";
import { rotasAuth } from "./routes/auth.routes.js";
import { rotasVeiculos } from "./routes/veiculos.routes.js";
import { rotasFuncionarios } from "./routes/funcionarios.routes.js";
import { rotasMotoristas } from "./routes/motoristas.routes.js";
import { rotasManutencoes } from "./routes/manutencoes.routes.js";
import { rotasViagens } from "./routes/viagens.routes.js";
import { rotasOcorrencias, rotasOcorrenciasGerais } from "./routes/ocorrencias.routes.js";
import { rotasRelatorios } from "./routes/relatorios.routes.js";

function obterOrigensPermitidas(): string[] {
  const listaConfigurada = process.env["ALLOWED_ORIGINS"]
    ?.split(",")
    .map(origem => origem.trim())
    .filter(Boolean);

  if (listaConfigurada && listaConfigurada.length > 0) {
    return listaConfigurada;
  }

  return [process.env["FRONTEND_ORIGIN"] ?? "http://localhost:3000"];
}

export const app = express();
const origensPermitidas = new Set(obterOrigensPermitidas());

app.set("trust proxy", 1);
app.disable("x-powered-by");

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  if (req.secure || process.env["NODE_ENV"] === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=15552000; includeSubDomains");
  }
  next();
});

app.use(
  cors({
    origin(origem, callback) {
      // Requisições sem Origin (ex.: apps mobile nativos, testes HTTP ou curl) são permitidas.
      if (!origem || origensPermitidas.has(origem)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
  }),
);
app.use(express.json());

app.get("/health", (_req, res) => {
  const commit = process.env["RENDER_GIT_COMMIT"] ?? process.env["GIT_COMMIT"] ?? null;
  res.status(200).json({
    status: "ok",
    ...(commit ? { commit } : {}),
    timestamp: new Date().toISOString(),
  });
});

app.get("/health/db", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: "ok", banco: "conectado", timestamp: new Date().toISOString() });
  } catch (erro) {
    console.error("Falha na verificação de saúde do banco:", erro);
    res.status(503).json({ status: "erro", banco: "indisponivel" });
  }
});

app.use("/auth", rotasAuth);
app.use("/veiculos", rotasVeiculos);
app.use("/funcionarios", rotasFuncionarios);
app.use("/motoristas", rotasMotoristas);
app.use("/manutencoes", rotasManutencoes);
app.use("/viagens", rotasViagens);
app.use("/viagens", rotasOcorrencias);
app.use("/ocorrencias", rotasOcorrenciasGerais);
app.use("/relatorios", rotasRelatorios);

function mensagemDuplicidade(erro: Prisma.PrismaClientKnownRequestError, caminho: string) {
  const detalhe = `${JSON.stringify(erro.meta ?? "")} ${erro.message}`.toLowerCase();
  if (detalhe.includes("placa")) return "Placa já cadastrada.";
  if (detalhe.includes("cpf")) return "CPF já cadastrado.";
  if (detalhe.includes("email")) return "E-mail já cadastrado.";
  if (detalhe.includes("cnh")) return "CNH já cadastrada.";
  if (detalhe.includes("funcionario_id") || detalhe.includes("funcionarioid")) {
    return "Funcionário já cadastrado como motorista.";
  }
  if (caminho.startsWith("/veiculos")) return "Placa já cadastrada.";
  return "Registro com dados únicos já cadastrado.";
}

const tratarErro: ErrorRequestHandler = (erro, req, res, _next) => {
  if (erro instanceof ErroApi) res.status(erro.status).json({ erro: erro.message });
  else if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === "P2002") {
    res.status(409).json({ erro: mensagemDuplicidade(erro, req.path) });
  } else if (erro.type === "entity.parse.failed") {
    res.status(400).json({ erro: "JSON inválido." });
  } else if (erro.type === "entity.too.large") {
    res.status(413).json({ erro: "Corpo muito grande." });
  } else {
    console.error("Erro interno na API:", erro);
    res.status(500).json({ erro: "Falha interna ao processar a solicitação." });
  }
};
app.use(tratarErro);
