import express, { type ErrorRequestHandler } from "express";
import cors from "cors";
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
