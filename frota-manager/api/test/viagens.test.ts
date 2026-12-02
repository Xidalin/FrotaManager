import { test } from "node:test";
import assert from "node:assert/strict";
import { autenticarComoAdmin, criarUsuarioELogar, iniciarApi } from "./api.js";

test("UC-01: viagem registra histórico e controla alocação e odômetro", async t => {
  const api = await iniciarApi(t);
  const { prisma } = await import("../src/database/prisma.js");
  const admin = await autenticarComoAdmin(api);
  const motoristaSessao = await criarUsuarioELogar(api, {
    cpf: "00000000001",
    nome: "Teste",
    cargo: "Motorista",
    role: "MOTORISTA",
    cnh: "00000000001",
    categoriaCnh: "B",
  });

  const motoristaId = motoristaSessao.usuario.motoristaId;
  assert(motoristaId);

  const veiculo = await prisma.veiculo.create({
    data: {
      placa: "ABC1D23",
      modelo: "Uno",
      marca: "Fiat",
      anoFabricacao: 2020,
      odometroAtual: 50,
    },
  });

  const dados = {
    motoristaId,
    veiculoId: veiculo.id,
    origem: "Palmas",
    destino: "Porto Nacional",
    dataSaida: "2026-12-01T12:00:00Z",
    previsaoChegada: "2026-12-01T13:00:00Z",
  };

  const enviar = (
    path: string,
    method: string,
    body: unknown,
    headers: Record<string, string> = admin.headers,
  ) =>
    fetch(`${api}/viagens${path}`, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    });

  assert.equal(
    (
      await enviar("", "POST", {
        ...dados,
        dataSaida: "2026-02-30T12:00:00Z",
      })
    ).status,
    400,
  );

  const respostas = await Promise.all([
    enviar("", "POST", dados),
    enviar("", "POST", dados),
  ]);

  assert.deepEqual(
    respostas.map(resposta => resposta.status).sort(),
    [201, 409],
  );

  const criada = (await respostas
    .find(resposta => resposta.status === 201)!
    .json()) as { id: string };
  const id = criada.id;

  const historico = (headers: Record<string, string> = motoristaSessao.headers) =>
    fetch(`${api}/viagens/${id}/historico`, { headers });

  const evento = (nome: string) =>
    enviar(
      `/${id}/eventos`,
      "POST",
      {
        evento: nome,
        local: "Posto de teste",
        observacao: "Registro de teste",
      },
      motoristaSessao.headers,
    );

  const patch = (
    acao: string,
    body: unknown,
    headers: Record<string, string> = motoristaSessao.headers,
  ) => enviar(`/${id}/${acao}`, "PATCH", body, headers);

  const reportarOcorrencia = () =>
    enviar(
      `/${id}/ocorrencias`,
      "POST",
      {
        tipo: "Pneu",
        descricao: "Pneu furado",
      },
      motoristaSessao.headers,
    );

  assert.equal((await historico()).status, 200);
  assert.equal((await evento("EVENTO_INVALIDO")).status, 400);
  assert.equal(
    (
      await enviar(
        `/${id}/ocorrencias`,
        "POST",
        {
          tipo: "",
          descricao: "",
        },
        motoristaSessao.headers,
      )
    ).status,
    400,
  );
  assert.equal((await reportarOcorrencia()).status, 409);
  assert.equal(
    (
      await (
        await fetch(`${api}/viagens?motoristaId=${motoristaId}`, {
          headers: admin.headers,
        })
      ).json()
    ).length,
    1,
  );
  assert.equal((await patch("iniciar", { odometroSaida: 60 })).status, 200);

  assert.equal((await evento("PARADA_REGISTRADA")).status, 201);
  assert.equal((await evento("PARADA_REGISTRADA")).status, 409);

  let viagemAtualizada = await prisma.viagem.findUniqueOrThrow({
    where: { id },
  });
  assert.equal(viagemAtualizada.status, "EM_ANDAMENTO");

  assert.equal((await evento("VIAGEM_RETOMADA")).status, 201);
  assert.equal((await evento("VIAGEM_RETOMADA")).status, 409);

  assert.equal((await reportarOcorrencia()).status, 201);
  const ocorrencias = (await (
    await fetch(`${api}/viagens/${id}/ocorrencias`, {
      headers: motoristaSessao.headers,
    })
  ).json()) as Array<{ viagemId: string }>;
  assert.equal(ocorrencias[0]?.viagemId, id);
  assert.equal(
    (
      await fetch(
        `${api}/viagens/00000000-0000-0000-0000-000000000000/ocorrencias`,
        { headers: admin.headers },
      )
    ).status,
    404,
  );
  assert.equal((await patch("concluir", { odometroChegada: 59 })).status, 422);
  assert.equal((await patch("concluir", { odometroChegada: 75 })).status, 200);
  assert.equal((await patch("cancelar", {}, admin.headers)).status, 409);

  const eventos = (await (await historico(admin.headers)).json()) as Array<{
    viagemId: string;
    evento: string;
    dados: {
      viagem: { id: string };
      detalhes: Record<string, string>;
      autor?: { id: string; role: string };
    };
    criadoEm: string;
  }>;

  assert.deepEqual(
    eventos.map(registro => registro.evento),
    [
      "CRIADA",
      "INICIADA",
      "PARADA_REGISTRADA",
      "VIAGEM_RETOMADA",
      "OCORRENCIA_REGISTRADA",
      "CONCLUIDA",
    ],
  );

  assert.ok(
    eventos.every(
      registro => registro.viagemId === id && registro.dados.viagem.id === id,
    ),
  );
  assert.equal(eventos[0]?.dados.autor?.role, "ADMIN");
  assert.equal(eventos[1]?.dados.autor?.role, "MOTORISTA");
  assert.equal(eventos[2]?.dados.detalhes.local, "Posto de teste");
  assert.ok(
    eventos.every((registro, indice) => {
      const anterior = eventos[indice - 1];

      return (
        indice === 0 ||
        (anterior !== undefined &&
          Date.parse(anterior.criadoEm) <= Date.parse(registro.criadoEm))
      );
    }),
  );

  viagemAtualizada = await prisma.viagem.findUniqueOrThrow({
    where: { id },
  });
  assert.equal(viagemAtualizada.status, "CONCLUIDA");

  const veiculoAtualizado = await prisma.veiculo.findUniqueOrThrow({
    where: { id: veiculo.id },
  });
  assert.equal(veiculoAtualizado.status, "DISPONIVEL");
  assert.equal(veiculoAtualizado.odometroAtual.toNumber(), 75);

  assert.equal(
    (await fetch(`${api}/viagens/invalid/historico`, { headers: admin.headers })).status,
    400,
  );
  assert.equal(
    (
      await fetch(
        `${api}/viagens/00000000-0000-0000-0000-000000000000/historico`,
        { headers: admin.headers },
      )
    ).status,
    404,
  );

  const segundaResposta = await enviar("", "POST", {
    ...dados,
    dataSaida: "2026-12-02T12:00:00Z",
    previsaoChegada: "2026-12-02T13:00:00Z",
  });

  assert.equal(segundaResposta.status, 201);

  const segundaViagem = (await segundaResposta.json()) as { id: string };

  assert.equal(
    (await enviar(`/${segundaViagem.id}/cancelar`, "PATCH", {}, admin.headers)).status,
    200,
  );

  const historicoCancelada = await prisma.historicoViagem.findMany({
    where: { viagemId: segundaViagem.id },
    orderBy: [{ criadoEm: "asc" }, { id: "asc" }],
  });

  assert.deepEqual(
    historicoCancelada.map(registro => registro.evento),
    ["CRIADA", "CANCELADA"],
  );
});
