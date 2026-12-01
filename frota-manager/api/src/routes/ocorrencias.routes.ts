import { Router } from "express";
import { lerId } from "../dtos/uuid.js";
import { ErroApi } from "../errors/erroApi.js";
import { prisma } from "../database/prisma.js";

export const rotasOcorrencias = Router();
rotasOcorrencias.post("/:id/ocorrencias", async (req, res) => {
  const viagemId = lerId(req.params.id);
  const { tipo, descricao } = req.body ?? {};
  if (typeof tipo !== "string" || !tipo.trim() || tipo.trim().length > 60 ||
      typeof descricao !== "string" || !descricao.trim())
    throw new ErroApi(400, "Informe tipo (até 60 caracteres) e descrição.");
  const registro = await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM viagens WHERE id = ${viagemId}::uuid FOR UPDATE`;
    const viagem = await tx.viagem.findFirst({ where: { id: viagemId, ativo: true } });
    if (!viagem) throw new ErroApi(404, "Viagem não encontrada.");
    if (viagem.status !== "EM_ANDAMENTO") throw new ErroApi(409, "A viagem precisa estar em andamento.");
    return tx.ocorrencia.create({ data: { viagemId, tipo: tipo.trim(), descricao: descricao.trim() } });
  });
  res.status(201).json(registro);
});
rotasOcorrencias.get("/:id/ocorrencias", async (req, res) => {
  const viagem = await prisma.viagem.findFirst({ where: { id: lerId(req.params.id), ativo: true },
    select: { ocorrencias: { where: { ativo: true }, orderBy: { criadoEm: "desc" } } } });
  if (!viagem) throw new ErroApi(404, "Viagem não encontrada.");
  res.json(viagem.ocorrencias);
});
