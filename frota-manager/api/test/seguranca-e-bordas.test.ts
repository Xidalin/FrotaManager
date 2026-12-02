import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { iniciarApi } from "./api.js";

function assinarTokenCustom(
  cabecalho: Record<string, unknown>,
  payload: Record<string, unknown>,
  segredo: string,
): string {
  const h = Buffer.from(JSON.stringify(cabecalho)).toString("base64url");
  const p = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", segredo).update(`${h}.${p}`).digest("base64url");
  return `${h}.${p}.${sig}`;
}

test("Segurança aprofundada, idempotência do seed, CORS e casos de borda de RBAC/Relatórios", async t => {
  const api = await iniciarApi(t);
  const { prisma } = await import("../src/database/prisma.js");
  const { executarSeed, SENHA_PADRAO_SEED } = await import("../prisma/seed.js");

  // 1) Idempotência do seed: executar 2x sem duplicar registros.
  const seed1 = await executarSeed(prisma);
  const seed2 = await executarSeed(prisma);
  assert.deepEqual(seed1, seed2);
  assert.equal(await prisma.funcionario.count(), 4);
  assert.equal(await prisma.motorista.count(), 2);
  assert.equal(await prisma.veiculo.count(), 4);

  const logar = (body: unknown) =>
    fetch(`${api}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

  // 2) Login com todas as credenciais do seed + trava de plataforma oposta.
  const respAdmin = await logar({
    cpf: "00011122233",
    senha: SENHA_PADRAO_SEED,
    plataforma: "WEB",
  });
  assert.equal(respAdmin.status, 200);
  const sessaoAdmin = (await respAdmin.json()) as {
    token: string;
    usuario: { id: string; role: string };
  };
  assert.equal(sessaoAdmin.usuario.role, "ADMIN");

  const respFunc = await logar({
    cpf: "33344455566",
    senha: SENHA_PADRAO_SEED,
    plataforma: "WEB",
  });
  assert.equal(respFunc.status, 200);
  const sessaoFunc = (await respFunc.json()) as {
    token: string;
    usuario: { id: string; role: string };
  };
  assert.equal(sessaoFunc.usuario.role, "FUNCIONARIO");

  const respMot = await logar({
    cpf: "11122233344",
    senha: SENHA_PADRAO_SEED,
    plataforma: "MOBILE",
  });
  assert.equal(respMot.status, 200);
  const sessaoMot = (await respMot.json()) as {
    token: string;
    usuario: { id: string; role: string; motoristaId: string };
  };
  assert.equal(sessaoMot.usuario.role, "MOTORISTA");
  assert.ok(sessaoMot.usuario.motoristaId);

  // Bloqueio nas plataformas invertidas para todos os perfis do seed.
  assert.equal(
    (await logar({ cpf: "00011122233", senha: SENHA_PADRAO_SEED, plataforma: "MOBILE" })).status,
    403,
  );
  assert.equal(
    (await logar({ cpf: "33344455566", senha: SENHA_PADRAO_SEED, plataforma: "MOBILE" })).status,
    403,
  );
  assert.equal(
    (await logar({ cpf: "11122233344", senha: SENHA_PADRAO_SEED, plataforma: "WEB" })).status,
    403,
  );
  assert.equal(
    (await logar({ cpf: "22233344455", senha: SENHA_PADRAO_SEED, plataforma: "WEB" })).status,
    403,
  );

  // 3) Ataques de JWT: malformado, sem Bearer, payload adulterado, alg=none, segredo errado, expirado, plataforma forjada.
  assert.equal((await fetch(`${api}/auth/me`)).status, 401);
  assert.equal(
    (await fetch(`${api}/auth/me`, { headers: { Authorization: "Token abc" } })).status,
    401,
  );
  assert.equal(
    (await fetch(`${api}/auth/me`, { headers: { Authorization: "Bearer malformado" } })).status,
    401,
  );

  // Adulteração de payload (tentar escalar FUNCIONARIO -> ADMIN mantendo assinatura original).
  const partesFunc = sessaoFunc.token.split(".");
  assert.equal(partesFunc.length, 3);
  const payloadEscalado = Buffer.from(
    JSON.stringify({
      sub: sessaoFunc.usuario.id,
      role: "ADMIN",
      plataforma: "WEB",
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
    }),
  ).toString("base64url");
  const tokenAdulterado = `${partesFunc[0]}.${payloadEscalado}.${partesFunc[2]}`;
  assert.equal(
    (await fetch(`${api}/auth/me`, { headers: { Authorization: `Bearer ${tokenAdulterado}` } }))
      .status,
    401,
  );

  const segredoTeste = process.env["JWT_SECRET"] ?? "test-jwt-secret-frotamanager";
  const agora = Math.floor(Date.now() / 1000);

  // alg=none rejeitado.
  const tokenAlgNone = assinarTokenCustom(
    { alg: "none", typ: "JWT" },
    { sub: sessaoAdmin.usuario.id, role: "ADMIN", plataforma: "WEB", iat: agora, exp: agora + 60 },
    segredoTeste,
  );
  assert.equal(
    (await fetch(`${api}/auth/me`, { headers: { Authorization: `Bearer ${tokenAlgNone}` } }))
      .status,
    401,
  );

  // Segredo incorreto rejeitado.
  const tokenSegredoErrado = assinarTokenCustom(
    { alg: "HS256", typ: "JWT" },
    { sub: sessaoAdmin.usuario.id, role: "ADMIN", plataforma: "WEB", iat: agora, exp: agora + 60 },
    "segredo-totalmente-diferente",
  );
  assert.equal(
    (await fetch(`${api}/auth/me`, { headers: { Authorization: `Bearer ${tokenSegredoErrado}` } }))
      .status,
    401,
  );

  // Token expirado rejeitado.
  const tokenExpirado = assinarTokenCustom(
    { alg: "HS256", typ: "JWT" },
    {
      sub: sessaoAdmin.usuario.id,
      role: "ADMIN",
      plataforma: "WEB",
      iat: agora - 120,
      exp: agora - 10,
    },
    segredoTeste,
  );
  assert.equal(
    (await fetch(`${api}/auth/me`, { headers: { Authorization: `Bearer ${tokenExpirado}` } }))
      .status,
    401,
  );

  // Defesa em profundidade no middleware autenticar: token com plataforma incompatível.
  const tokenMotoristaWeb = assinarTokenCustom(
    { alg: "HS256", typ: "JWT" },
    {
      sub: sessaoMot.usuario.id,
      role: "MOTORISTA",
      plataforma: "WEB",
      motoristaId: sessaoMot.usuario.motoristaId,
      iat: agora,
      exp: agora + 600,
    },
    segredoTeste,
  );
  assert.equal(
    (await fetch(`${api}/viagens`, { headers: { Authorization: `Bearer ${tokenMotoristaWeb}` } }))
      .status,
    403,
  );

  // 4) Nenhum endpoint expõe senhaHash.
  const headersAdmin = { Authorization: `Bearer ${sessaoAdmin.token}` };
  const listaFuncionarios = (await (
    await fetch(`${api}/funcionarios`, { headers: headersAdmin })
  ).json()) as Array<Record<string, unknown>>;
  assert.ok(listaFuncionarios.every(f => !("senhaHash" in f) && !("senha_hash" in f)));

  const listaMotoristas = (await (
    await fetch(`${api}/motoristas`, { headers: headersAdmin })
  ).json()) as Array<{ funcionario: Record<string, unknown> }>;
  assert.ok(
    listaMotoristas.every(
      m => !("senhaHash" in m.funcionario) && !("senha_hash" in m.funcionario),
    ),
  );

  // 5) Mudança de role no banco revoga token antigo imediatamente (401) e redefinição de senha pelo ADMIN.
  assert.equal(
    (
      await fetch(`${api}/funcionarios/${sessaoFunc.usuario.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...headersAdmin },
        body: JSON.stringify({ role: "ADMIN", senha: "resetAdmin99" }),
      })
    ).status,
    200,
  );
  // Token antigo de FUNCIONARIO não é mais aceito.
  assert.equal(
    (await fetch(`${api}/auth/me`, { headers: { Authorization: `Bearer ${sessaoFunc.token}` } }))
      .status,
    401,
  );
  // Senha antiga falha e senha redefinida pelo ADMIN funciona.
  assert.equal(
    (await logar({ cpf: "33344455566", senha: SENHA_PADRAO_SEED, plataforma: "WEB" })).status,
    401,
  );
  assert.equal(
    (await logar({ cpf: "33344455566", senha: "resetAdmin99", plataforma: "WEB" })).status,
    200,
  );

  // 6) Validações de troca de senha e integridade motorista <-> role.
  assert.equal(
    (
      await fetch(`${api}/auth/senha`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...headersAdmin },
        body: JSON.stringify({ senhaAtual: SENHA_PADRAO_SEED, novaSenha: SENHA_PADRAO_SEED }),
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await fetch(`${api}/auth/senha`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...headersAdmin },
        body: JSON.stringify({ senhaAtual: SENHA_PADRAO_SEED, novaSenha: "123" }),
      })
    ).status,
    400,
  );
  // Impede trocar role de funcionário enquanto motorista estiver ativo.
  assert.equal(
    (
      await fetch(`${api}/funcionarios/${sessaoMot.usuario.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...headersAdmin },
        body: JSON.stringify({ role: "FUNCIONARIO" }),
      })
    ).status,
    409,
  );
  // Inativar motorista revoga acesso Mobile imediatamente mesmo com funcionário ativo.
  assert.equal(
    (
      await fetch(`${api}/motoristas/${sessaoMot.usuario.motoristaId}`, {
        method: "DELETE",
        headers: headersAdmin,
      })
    ).status,
    204,
  );
  assert.equal(
    (await fetch(`${api}/viagens`, { headers: { Authorization: `Bearer ${sessaoMot.token}` } }))
      .status,
    403,
  );
  assert.equal(
    (await logar({ cpf: "11122233344", senha: SENHA_PADRAO_SEED, plataforma: "MOBILE" })).status,
    403,
  );

  // 7) Casos de borda do Relatório Operacional (viagens canceladas/em andamento não somam km, validações 400/404).
  const mot2Login = (await (
    await logar({ cpf: "22233344455", senha: SENHA_PADRAO_SEED, plataforma: "MOBILE" })
  ).json()) as { token: string; usuario: { motoristaId: string } };
  const headersMot2 = { Authorization: `Bearer ${mot2Login.token}` };

  const veiculos = (await (
    await fetch(`${api}/veiculos`, { headers: headersAdmin })
  ).json()) as Array<{ id: number; placa: string; odometroAtual?: number; quilometragem: number }>;
  const veiculoStrada = veiculos.find(v => v.placa === "ABC1D23");
  assert(veiculoStrada);

  // Viagem cancelada no dia 2026-12-15 (não pode somar km).
  const viagemCanc = (await (
    await fetch(`${api}/viagens`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headersAdmin },
      body: JSON.stringify({
        veiculoId: veiculoStrada.id,
        motoristaId: mot2Login.usuario.motoristaId,
        origem: "Palmas",
        destino: "Lajeado",
        dataSaida: "2026-12-15T08:00:00Z",
        previsaoChegada: "2026-12-15T09:00:00Z",
      }),
    })
  ).json()) as { id: string };
  assert.equal(
    (
      await fetch(`${api}/viagens/${viagemCanc.id}/cancelar`, {
        method: "PATCH",
        headers: headersAdmin,
      })
    ).status,
    200,
  );

  // Viagem em andamento no dia 2026-12-15 (não pode somar km ainda).
  const viagemAndamento = (await (
    await fetch(`${api}/viagens`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headersAdmin },
      body: JSON.stringify({
        veiculoId: veiculoStrada.id,
        motoristaId: mot2Login.usuario.motoristaId,
        origem: "Palmas",
        destino: "Taquaruçu",
        dataSaida: "2026-12-15T14:00:00Z",
        previsaoChegada: "2026-12-15T16:00:00Z",
      }),
    })
  ).json()) as { id: string };
  assert.equal(
    (
      await fetch(`${api}/viagens/${viagemAndamento.id}/iniciar`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...headersMot2 },
        body: JSON.stringify({ odometroSaida: 42500 }),
      })
    ).status,
    200,
  );

  // Filtro de mesmo dia (dataInicio == dataFim): conta 2 viagens (1 cancelada, 1 em andamento) e 0 km.
  const relMesmoDia = (await (
    await fetch(
      `${api}/relatorios/operacional?dataInicio=2026-12-15&dataFim=2026-12-15&veiculoId=${veiculoStrada.id}`,
      { headers: headersAdmin },
    )
  ).json()) as {
    resumo: {
      totalViagens: number;
      viagensCanceladas: number;
      viagensEmAndamento: number;
      viagensConcluidas: number;
      quilometragemTotalPercorrida: number;
    };
  };
  assert.equal(relMesmoDia.resumo.totalViagens, 2);
  assert.equal(relMesmoDia.resumo.viagensCanceladas, 1);
  assert.equal(relMesmoDia.resumo.viagensEmAndamento, 1);
  assert.equal(relMesmoDia.resumo.viagensConcluidas, 0);
  assert.equal(relMesmoDia.resumo.quilometragemTotalPercorrida, 0);

  // Parâmetros inválidos em /relatorios/operacional.
  for (const query of [
    "dataInicio=2026-02-30",
    "dataFim=invalida",
    "veiculoId=abc",
    "veiculoId=0",
    "placa=123",
    "desconhecido=1",
  ]) {
    assert.equal(
      (await fetch(`${api}/relatorios/operacional?${query}`, { headers: headersAdmin })).status,
      400,
      `Query ?${query} deveria retornar 400`,
    );
  }
  assert.equal(
    (await fetch(`${api}/relatorios/operacional?placa=ZZZ9Z99`, { headers: headersAdmin })).status,
    404,
  );

  // 8) CORS: origem permitida recebe header; origem não autorizada não recebe.
  const corsPermitido = await fetch(`${api}/auth/me`, {
    headers: { Origin: "http://localhost:3000", ...headersAdmin },
  });
  assert.equal(corsPermitido.status, 200);
  assert.equal(corsPermitido.headers.get("access-control-allow-origin"), "http://localhost:3000");

  const corsBloqueado = await fetch(`${api}/auth/me`, {
    headers: { Origin: "http://malicioso.exemplo", ...headersAdmin },
  });
  assert.equal(corsBloqueado.headers.get("access-control-allow-origin"), null);

  // 9) Health checks públicos e cabeçalhos de segurança.
  const health = await fetch(`${api}/health`);
  assert.equal(health.status, 200);
  assert.equal(health.headers.get("x-powered-by"), null);
  assert.equal(health.headers.get("x-content-type-options"), "nosniff");
  assert.equal(health.headers.get("x-frame-options"), "DENY");
  assert.equal(((await health.json()) as { status: string }).status, "ok");

  const healthDb = await fetch(`${api}/health/db`);
  assert.equal(healthDb.status, 200);
  const corpoHealthDb = (await healthDb.json()) as { status: string; banco: string };
  assert.equal(corpoHealthDb.status, "ok");
  assert.equal(corpoHealthDb.banco, "conectado");
});
