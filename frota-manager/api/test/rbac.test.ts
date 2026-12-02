import { test } from "node:test";
import assert from "node:assert/strict";
import { autenticarComoAdmin, criarUsuarioELogar, iniciarApi } from "./api.js";

test("RBAC & RN-04: permissões de ADMIN, FUNCIONARIO e isolamento estrito entre motoristas", async t => {
  const api = await iniciarApi(t);
  const admin = await autenticarComoAdmin(api, "11100022233");
  const funcionario = await criarUsuarioELogar(api, {
    cpf: "22200033344",
    role: "FUNCIONARIO",
  });
  const motoristaA = await criarUsuarioELogar(api, {
    cpf: "33300044455",
    role: "MOTORISTA",
    cnh: "33300044455",
  });
  const motoristaB = await criarUsuarioELogar(api, {
    cpf: "44400055566",
    role: "MOTORISTA",
    cnh: "44400055566",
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

  // FUNCIONARIO NÃO pode cadastrar, editar nem inativar funcionários (exclusivo ADMIN).
  assert.equal(
    (
      await jsonReq("/funcionarios", "POST", funcionario.headers, {
        nome: "Novo",
        cpf: "55500066677",
        cargo: "Auxiliar",
        senha: "senha123",
        inicioContrato: "2026-01-01",
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await jsonReq(`/funcionarios/${funcionario.usuario.id}`, "PATCH", funcionario.headers, {
        cargo: "Gerente",
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await fetch(`${api}/funcionarios/${motoristaB.usuario.id}`, {
        method: "DELETE",
        headers: funcionario.headers,
      })
    ).status,
    403,
  );
  // Mas FUNCIONARIO pode listar funcionários para cadastrar motoristas.
  assert.equal(
    (await fetch(`${api}/funcionarios`, { headers: funcionario.headers })).status,
    200,
  );
  // FUNCIONARIO não pode vincular um ADMIN como motorista (409).
  assert.equal(
    (
      await jsonReq("/motoristas", "POST", funcionario.headers, {
        funcionarioId: admin.usuario.id,
        cnh: "99988877766",
        categoriaCnh: "B",
      })
    ).status,
    409,
  );

  // ADMIN não pode se auto-inativar nem remover a própria role de único admin.
  assert.equal(
    (
      await fetch(`${api}/funcionarios/${admin.usuario.id}`, {
        method: "DELETE",
        headers: admin.headers,
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await jsonReq(`/funcionarios/${admin.usuario.id}`, "PATCH", admin.headers, {
        role: "FUNCIONARIO",
      })
    ).status,
    409,
  );

  // MOTORISTA é bloqueado em todos os recursos administrativos/operacionais Web.
  for (const rota of [
    "/veiculos",
    "/funcionarios",
    "/motoristas",
    "/manutencoes",
    "/ocorrencias",
    "/relatorios/estatisticas",
    "/relatorios/operacional",
  ]) {
    assert.equal(
      (await fetch(`${api}${rota}`, { headers: motoristaA.headers })).status,
      403,
      `MOTORISTA deveria receber 403 em GET ${rota}`,
    );
  }

  // FUNCIONARIO cadastra 2 veículos e agenda 1 viagem para cada motorista.
  const v1 = (await (
    await jsonReq("/veiculos", "POST", funcionario.headers, {
      placa: "AAA1B23",
      marca: "Fiat",
      modelo: "Strada",
      ano: 2023,
      quilometragem: 1000,
    })
  ).json()) as { id: number };
  const v2 = (await (
    await jsonReq("/veiculos", "POST", funcionario.headers, {
      placa: "BBB2C34",
      marca: "VW",
      modelo: "Saveiro",
      ano: 2024,
      quilometragem: 500,
    })
  ).json()) as { id: number };

  // MOTORISTA não pode agendar viagem.
  assert.equal(
    (
      await jsonReq("/viagens", "POST", motoristaA.headers, {
        veiculoId: v1.id,
        motoristaId: motoristaA.usuario.motoristaId,
        origem: "Palmas",
        destino: "Araguaína",
        dataSaida: "2026-12-10T08:00:00Z",
        previsaoChegada: "2026-12-10T14:00:00Z",
      })
    ).status,
    403,
  );

  const viagemA = (await (
    await jsonReq("/viagens", "POST", funcionario.headers, {
      veiculoId: v1.id,
      motoristaId: motoristaA.usuario.motoristaId,
      origem: "Palmas",
      destino: "Araguaína",
      dataSaida: "2026-12-10T08:00:00Z",
      previsaoChegada: "2026-12-10T14:00:00Z",
    })
  ).json()) as { id: string };

  const viagemB = (await (
    await jsonReq("/viagens", "POST", funcionario.headers, {
      veiculoId: v2.id,
      motoristaId: motoristaB.usuario.motoristaId,
      origem: "Palmas",
      destino: "Gurupi",
      dataSaida: "2026-12-10T09:00:00Z",
      previsaoChegada: "2026-12-10T13:00:00Z",
    })
  ).json()) as { id: string };

  // RN-04: Motorista A só vê a própria viagem, mesmo tentando forjar query ?motoristaId=B.
  const listaA = (await (
    await fetch(`${api}/viagens?motoristaId=${motoristaB.usuario.motoristaId}`, {
      headers: motoristaA.headers,
    })
  ).json()) as Array<{ id: string; veiculo: { placa: string } }>;
  assert.equal(listaA.length, 1);
  assert.equal(listaA[0]?.id, viagemA.id);
  assert.equal(listaA[0]?.veiculo.placa, "AAA1B23");

  // RN-04: Motorista B não pode iniciar, ver histórico nem acessar ocorrências da viagem de A.
  assert.equal(
    (
      await jsonReq(`/viagens/${viagemA.id}/iniciar`, "PATCH", motoristaB.headers, {
        odometroSaida: 1000,
      })
    ).status,
    403,
  );
  assert.equal(
    (await fetch(`${api}/viagens/${viagemA.id}/historico`, { headers: motoristaB.headers }))
      .status,
    403,
  );
  assert.equal(
    (await fetch(`${api}/viagens/${viagemA.id}/ocorrencias`, { headers: motoristaB.headers }))
      .status,
    403,
  );

  // Motorista A inicia a própria viagem; Motorista B ainda não pode reportar evento/ocorrência nem concluir.
  assert.equal(
    (
      await jsonReq(`/viagens/${viagemA.id}/iniciar`, "PATCH", motoristaA.headers, {
        odometroSaida: 1010,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await jsonReq(`/viagens/${viagemA.id}/ocorrencias`, "POST", motoristaB.headers, {
        tipo: "Avaria",
        descricao: "Tentativa indevida",
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await jsonReq(`/viagens/${viagemA.id}/eventos`, "POST", motoristaB.headers, {
        evento: "PARADA_REGISTRADA",
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await jsonReq(`/viagens/${viagemA.id}/concluir`, "PATCH", motoristaB.headers, {
        odometroChegada: 1200,
      })
    ).status,
    403,
  );

  // FUNCIONARIO não executa ações de campo do motorista (iniciar/ocorrencias/concluir).
  assert.equal(
    (
      await jsonReq(`/viagens/${viagemB.id}/iniciar`, "PATCH", funcionario.headers, {
        odometroSaida: 500,
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await jsonReq(`/viagens/${viagemA.id}/ocorrencias`, "POST", funcionario.headers, {
        tipo: "Teste",
        descricao: "Bloqueado para funcionário",
      })
    ).status,
    403,
  );

  // ADMIN tem permissão total na API (incluindo iniciar, reportar ocorrência e concluir qualquer viagem).
  assert.equal(
    (
      await jsonReq(`/viagens/${viagemB.id}/iniciar`, "PATCH", admin.headers, {
        odometroSaida: 510,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await jsonReq(`/viagens/${viagemB.id}/ocorrencias`, "POST", admin.headers, {
        tipo: "Contingência",
        descricao: "Registrada pelo administrador",
      })
    ).status,
    201,
  );
  assert.equal(
    (
      await jsonReq(`/viagens/${viagemB.id}/concluir`, "PATCH", admin.headers, {
        odometroChegada: 610,
      })
    ).status,
    200,
  );

  // GET /ocorrencias geral disponível para ADMIN e FUNCIONARIO.
  const ocorrenciasGeral = await fetch(`${api}/ocorrencias`, { headers: funcionario.headers });
  assert.equal(ocorrenciasGeral.status, 200);
  const listaOcorrencias = (await ocorrenciasGeral.json()) as Array<{ tipo: string }>;
  assert.equal(listaOcorrencias.length, 1);
  assert.equal(listaOcorrencias[0]?.tipo, "Contingência");
});
