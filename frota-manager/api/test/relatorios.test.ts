import { test } from "node:test";
import assert from "node:assert/strict";
import { autenticarComoAdmin, criarUsuarioELogar, iniciarApi } from "./api.js";

test("RF-03: estatísticas para ADMIN/FUNCIONARIO e relatório operacional geral exclusivo para ADMIN", async t => {
  const api = await iniciarApi(t);
  const admin = await autenticarComoAdmin(api, "50010020033");
  const funcionario = await criarUsuarioELogar(api, {
    cpf: "50010020044",
    role: "FUNCIONARIO",
  });
  const motorista = await criarUsuarioELogar(api, {
    cpf: "50010020055",
    role: "MOTORISTA",
    cnh: "50010020055",
  });

  const jsonReq = (
    path: string,
    method: string,
    headers: Record<string, string>,
    body?: unknown,
  ) =>
    fetch(`${api}${path}`, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });

  // Cadastra 2 veículos.
  const v1 = (await (
    await jsonReq("/veiculos", "POST", admin.headers, {
      placa: "REL1A23",
      marca: "Fiat",
      modelo: "Strada",
      ano: 2023,
      quilometragem: 1000,
    })
  ).json()) as { id: number };

  const v2 = (await (
    await jsonReq("/veiculos", "POST", admin.headers, {
      placa: "REL2B34",
      marca: "Renault",
      modelo: "Master",
      ano: 2024,
      quilometragem: 2000,
    })
  ).json()) as { id: number };

  // Viagem 1 (concluída: 125.5 km rodados + 1 ocorrência) em v1.
  const viagem1 = (await (
    await jsonReq("/viagens", "POST", funcionario.headers, {
      veiculoId: v1.id,
      motoristaId: motorista.usuario.motoristaId,
      origem: "Palmas",
      destino: "Paraíso",
      dataSaida: "2026-11-10T08:00:00Z",
      previsaoChegada: "2026-11-10T10:00:00Z",
    })
  ).json()) as { id: string };

  assert.equal(
    (
      await jsonReq(`/viagens/${viagem1.id}/iniciar`, "PATCH", motorista.headers, {
        odometroSaida: 1000,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await jsonReq(`/viagens/${viagem1.id}/ocorrencias`, "POST", motorista.headers, {
        tipo: "Pneu",
        descricao: "Pneu calibrado em rota",
      })
    ).status,
    201,
  );
  assert.equal(
    (
      await jsonReq(`/viagens/${viagem1.id}/concluir`, "PATCH", motorista.headers, {
        odometroChegada: 1125.5,
      })
    ).status,
    200,
  );

  // Viagem 2 (concluída: 74.5 km rodados) em v1 em dezembro.
  const viagem2 = (await (
    await jsonReq("/viagens", "POST", funcionario.headers, {
      veiculoId: v1.id,
      motoristaId: motorista.usuario.motoristaId,
      origem: "Palmas",
      destino: "Porto Nacional",
      dataSaida: "2026-12-05T08:00:00Z",
      previsaoChegada: "2026-12-05T10:00:00Z",
    })
  ).json()) as { id: string };

  assert.equal(
    (
      await jsonReq(`/viagens/${viagem2.id}/iniciar`, "PATCH", motorista.headers, {
        odometroSaida: 1125.5,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await jsonReq(`/viagens/${viagem2.id}/concluir`, "PATCH", motorista.headers, {
        odometroChegada: 1200,
      })
    ).status,
    200,
  );

  // Viagem 3 (agendada) em v1.
  assert.equal(
    (
      await jsonReq("/viagens", "POST", funcionario.headers, {
        veiculoId: v1.id,
        motoristaId: motorista.usuario.motoristaId,
        origem: "Palmas",
        destino: "Miracema",
        dataSaida: "2026-12-20T08:00:00Z",
        previsaoChegada: "2026-12-20T10:00:00Z",
      })
    ).status,
    201,
  );

  // Manutenção em andamento/agendada no v2.
  assert.equal(
    (
      await jsonReq("/manutencoes", "POST", funcionario.headers, {
        placa: "REL2B34",
        tipo: "PREVENTIVA",
        dataInicio: "2026-12-01T10:00:00Z",
        previsaoTermino: "2026-12-02T18:00:00Z",
        observacoes: "Revisão de 2000 km",
      })
    ).status,
    201,
  );

  // 1) GET /relatorios/estatisticas -> liberado para FUNCIONARIO e ADMIN; bloqueado para MOTORISTA e sem token.
  assert.equal((await fetch(`${api}/relatorios/estatisticas`)).status, 401);
  assert.equal(
    (await fetch(`${api}/relatorios/estatisticas`, { headers: motorista.headers })).status,
    403,
  );

  const estFunc = await fetch(`${api}/relatorios/estatisticas`, { headers: funcionario.headers });
  assert.equal(estFunc.status, 200);
  const dadosEst = (await estFunc.json()) as {
    frota: { totalAtivos: number; disponiveis: number; emViagem: number; emManutencao: number };
    motoristas: { totalAtivos: number };
    viagens: { total: number; agendadas: number; emAndamento: number; concluidas: number; canceladas: number };
    manutencoes: { abertas: number; concluidas: number };
    ocorrencias: { total: number };
  };
  assert.deepEqual(dadosEst.frota, {
    totalAtivos: 2,
    disponiveis: 1,
    emViagem: 0,
    emManutencao: 1,
  });
  assert.equal(dadosEst.motoristas.totalAtivos, 1);
  assert.deepEqual(dadosEst.viagens, {
    total: 3,
    agendadas: 1,
    emAndamento: 0,
    concluidas: 2,
    canceladas: 0,
  });
  assert.equal(dadosEst.manutencoes.abertas, 1);
  assert.equal(dadosEst.ocorrencias.total, 1);

  assert.equal(
    (await fetch(`${api}/relatorios/estatisticas`, { headers: admin.headers })).status,
    200,
  );

  // 2) GET /relatorios/operacional -> EXCLUSIVO ADMIN.
  assert.equal((await fetch(`${api}/relatorios/operacional`)).status, 401);
  assert.equal(
    (await fetch(`${api}/relatorios/operacional`, { headers: funcionario.headers })).status,
    403,
  );
  assert.equal(
    (await fetch(`${api}/relatorios/operacional`, { headers: motorista.headers })).status,
    403,
  );

  // Validação de parâmetros inválidos (400) e veículo inexistente (404).
  assert.equal(
    (
      await fetch(`${api}/relatorios/operacional?dataInicio=2026-12-10&dataFim=2026-12-01`, {
        headers: admin.headers,
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await fetch(`${api}/relatorios/operacional?veiculoId=999999`, {
        headers: admin.headers,
      })
    ).status,
    404,
  );

  // Relatório geral completo.
  const relatorioGeral = (await (
    await fetch(`${api}/relatorios/operacional`, { headers: admin.headers })
  ).json()) as {
    resumo: {
      totalVeiculos: number;
      totalViagens: number;
      viagensConcluidas: number;
      quilometragemTotalPercorrida: number;
      totalManutencoes: number;
      totalOcorrencias: number;
    };
    porVeiculo: Array<{
      veiculoId: number;
      placa: string;
      quilometragemPercorrida: number;
      viagensConcluidas: number;
      totalOcorrencias: number;
      manutencoes: { total: number; preventivas: number };
    }>;
  };

  assert.equal(relatorioGeral.resumo.totalVeiculos, 2);
  assert.equal(relatorioGeral.resumo.totalViagens, 3);
  assert.equal(relatorioGeral.resumo.viagensConcluidas, 2);
  assert.equal(relatorioGeral.resumo.quilometragemTotalPercorrida, 200);
  assert.equal(relatorioGeral.resumo.totalManutencoes, 1);
  assert.equal(relatorioGeral.resumo.totalOcorrencias, 1);

  const resumoV1 = relatorioGeral.porVeiculo.find(v => v.veiculoId === v1.id);
  const resumoV2 = relatorioGeral.porVeiculo.find(v => v.veiculoId === v2.id);
  assert.equal(resumoV1?.quilometragemPercorrida, 200);
  assert.equal(resumoV1?.viagensConcluidas, 2);
  assert.equal(resumoV1?.totalOcorrencias, 1);
  assert.equal(resumoV2?.manutencoes.preventivas, 1);

  // Filtro por período (apenas novembro -> só viagem 1: 125.5 km e 1 ocorrência) e placa.
  const relatorioNovembro = (await (
    await fetch(
      `${api}/relatorios/operacional?dataInicio=2026-11-01&dataFim=2026-11-30&placa=rel-1a23`,
      { headers: admin.headers },
    )
  ).json()) as {
    resumo: {
      totalVeiculos: number;
      totalViagens: number;
      viagensConcluidas: number;
      quilometragemTotalPercorrida: number;
      totalOcorrencias: number;
    };
  };

  assert.equal(relatorioNovembro.resumo.totalVeiculos, 1);
  assert.equal(relatorioNovembro.resumo.totalViagens, 1);
  assert.equal(relatorioNovembro.resumo.viagensConcluidas, 1);
  assert.equal(relatorioNovembro.resumo.quilometragemTotalPercorrida, 125.5);
  assert.equal(relatorioNovembro.resumo.totalOcorrencias, 1);
});
