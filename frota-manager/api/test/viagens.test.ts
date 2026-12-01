import { test } from "node:test";
import assert from "node:assert/strict";
import { iniciarApi } from "./api.js";

test("UC-01: alocação, conflito, ciclo da viagem e odômetro", async t => {
  const api = await iniciarApi(t);
  const { prisma } = await import("../src/database/prisma.js");
  const motorista = await prisma.motorista.create({ data: { cnh:"00000000001", categoriaCnh:"B",
    funcionario:{ create:{ nome:"Teste", cpf:"00000000001", cargo:"Motorista", inicioContrato:new Date() } } } });
  const veiculo = await prisma.veiculo.create({ data:{ placa:"ABC1D23", modelo:"Uno", marca:"Fiat", anoFabricacao:2020, odometroAtual:50 } });
  const dados = { motoristaId:motorista.id, veiculoId:veiculo.id, origem:"Palmas", destino:"Porto Nacional",
    dataSaida:"2026-12-01T12:00:00Z", previsaoChegada:"2026-12-01T13:00:00Z" };
  const enviar = (path:string, method:string, body:unknown) => fetch(api + "/viagens" + path, {
    method, headers:{"Content-Type":"application/json"}, body:JSON.stringify(body) });
  assert.equal((await enviar("", "POST", {...dados,dataSaida:"2026-02-30T12:00:00Z"})).status,400);
  const respostas = await Promise.all([enviar("", "POST", dados), enviar("", "POST", dados)]);
  assert.deepEqual(respostas.map(r=>r.status).sort(),[201,409]);
  const { id } = await respostas.find(r=>r.status===201)!.json();
  assert.equal((await (await fetch(api+"/viagens?motoristaId="+motorista.id)).json()).length,1);
  const patch = (acao:string, body:unknown) => enviar("/"+id+"/"+acao,"PATCH",body);
  const reportar = () => enviar("/"+id+"/ocorrencias","POST",{tipo:"Pneu",descricao:"Pneu furado"});
  assert.equal((await enviar("/"+id+"/ocorrencias","POST",{tipo:"",descricao:""})).status,400);
  assert.equal((await reportar()).status,409);
  assert.equal((await patch("iniciar",{odometroSaida:60})).status,200);
  assert.equal((await reportar()).status,201);
  const ocorrencias = await (await fetch(api+"/viagens/"+id+"/ocorrencias")).json();
  assert.equal(ocorrencias[0].viagemId,id);
  assert.equal((await fetch(api+"/viagens/00000000-0000-0000-0000-000000000000/ocorrencias")).status,404);
  assert.equal((await patch("concluir",{odometroChegada:59})).status,422);
  assert.equal((await patch("concluir",{odometroChegada:75})).status,200);
  assert.equal((await patch("cancelar",{})).status,409);
  const atualizado = await prisma.veiculo.findUniqueOrThrow({where:{id:veiculo.id}});
  assert.equal(atualizado.status,"DISPONIVEL");
  assert.equal(atualizado.odometroAtual.toNumber(),75);
});
