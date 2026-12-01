import { Router } from "express";
import { lerId } from "../dtos/uuid.js";
import { ErroApi } from "../errors/erroApi.js";
import { prisma } from "../database/prisma.js";
import * as viagens from "../services/viagens.services.js";

export const rotasOcorrencias = Router();

rotasOcorrencias.post("/:id/ocorrencias", async (req, res) => {
  const viagemId = lerId(req.params.id);
  const { tipo, descricao } = req.body ?? {};

  if (
    typeof tipo !== "string" ||
    !tipo.trim() ||
    tipo.trim().length > 60 ||
    typeof descricao !== "string" ||
    !descricao.trim()
  ) {
    throw new ErroApi(400, "Informe tipo (até 60 caracteres) e descrição.");
  }

  const registro = await viagens.registrarOcorrencia(
    viagemId,
    tipo.trim(),
    descricao.trim(),
  );

  res.status(201).json(registro);
});

rotasOcorrencias.get("/:id/ocorrencias", async (req, res) => {
  const viagem = await prisma.viagem.findFirst({
    where: { id: lerId(req.params.id), ativo: true },
    select: {
      ocorrencias: {
        where: { ativo: true },
        orderBy: { criadoEm: "desc" },
      },
    },
  });

  if (!viagem) {
    throw new ErroApi(404, "Viagem não encontrada.");
  }

  res.json(viagem.ocorrencias);
});
