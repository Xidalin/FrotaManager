import { test } from "node:test";
import assert from "node:assert/strict";
import { autenticarComoAdmin, criarUsuarioELogar, iniciarApi } from "./api.js";

test("RF-01: vínculo com funcionário, duplicidades e inativação de motorista", async t => {
  const api = await iniciarApi(t);
  const admin = await autenticarComoAdmin(api);
  const funcionarioSessao = await criarUsuarioELogar(api, {
    cpf: "77700011122",
    role: "FUNCIONARIO",
  });

  const enviar = (
    path: string,
    method: string,
    body: unknown,
    headers: Record<string, string>,
  ) =>
    fetch(api + path, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    });

  async function criarFuncionario(cpf: string) {
    const resposta = await enviar(
      "/funcionarios",
      "POST",
      {
        cpf,
        nome: "Pessoa de teste",
        cargo: "Motorista",
        senha: "senha123",
        inicioContrato: "2026-11-26",
      },
      admin.headers,
    );
    assert.equal(resposta.status, 201);
    const corpo = (await resposta.json()) as { id: string; senhaHash?: unknown };
    assert.equal(corpo.senhaHash, undefined);
    return corpo.id;
  }

  const funcionarioId = await criarFuncionario("00000000001");
  const segundo = await criarFuncionario("00000000002");

  // FUNCIONARIO mantém permissão de cadastro/edição/inativação de motoristas.
  const dados = { funcionarioId, cnh: "00000000001", categoriaCnh: "b" };
  const criar = (body: unknown) => enviar("/motoristas", "POST", body, funcionarioSessao.headers);
  assert.equal((await criar({ ...dados, cnh: "123" })).status, 400);
  const criado = await criar(dados);
  assert.equal(criado.status, 201);
  const motorista = await criado.json();
  assert.equal(motorista.categoriaCnh, "B");
  assert.equal(motorista.funcionario.nome, "Pessoa de teste");
  assert.equal(motorista.funcionario.role, "MOTORISTA");
  assert.equal((await criar({ ...dados, funcionarioId: segundo })).status, 409);
  assert.equal((await criar({ ...dados, cnh: "00000000002" })).status, 409);
  const caminho = "/motoristas/" + motorista.id;
  assert.equal(
    (await enviar(caminho, "PATCH", { categoriaCnh: "D" }, funcionarioSessao.headers)).status,
    200,
  );
  const lista = await (
    await fetch(api + "/motoristas", { headers: funcionarioSessao.headers })
  ).json();
  assert.equal(lista[0].categoriaCnh, "D");
  assert.equal(
    (await fetch(api + caminho, { method: "DELETE", headers: funcionarioSessao.headers })).status,
    204,
  );
  assert.deepEqual(
    await (await fetch(api + "/motoristas", { headers: funcionarioSessao.headers })).json(),
    [],
  );
  const funcionarios = (await (
    await fetch(api + "/funcionarios", { headers: funcionarioSessao.headers })
  ).json()) as Array<{
    id: string;
    possuiMotorista: boolean;
  }>;
  assert.equal(funcionarios.find(f => f.id === funcionarioId)?.possuiMotorista, true);
  assert.equal(funcionarios.find(f => f.id === segundo)?.possuiMotorista, false);
  assert.equal(
    (await enviar(caminho, "PATCH", { categoriaCnh: "C" }, funcionarioSessao.headers)).status,
    404,
  );
  assert.equal(
    (await fetch(api + "/funcionarios/" + segundo, { method: "DELETE", headers: admin.headers }))
      .status,
    204,
  );
  assert.equal(
    (await criar({ funcionarioId: segundo, cnh: "00000000003", categoriaCnh: "B" })).status,
    404,
  );
});
