import { test } from "node:test";
import assert from "node:assert/strict";
import { autenticarComoAdmin, criarUsuarioELogar, iniciarApi } from "./api.js";

test("Auth & Plataforma: login por CPF (prioritário) e e-mail, separação estrita Web vs Mobile e troca de senha", async t => {
  const api = await iniciarApi(t);
  const admin = await autenticarComoAdmin(api, "10020030044");
  const funcionario = await criarUsuarioELogar(api, {
    cpf: "20030040055",
    email: "func@frotamanager.local",
    role: "FUNCIONARIO",
  });
  const motorista = await criarUsuarioELogar(api, {
    cpf: "30040050066",
    email: "motorista@frotamanager.local",
    role: "MOTORISTA",
    cnh: "30040050066",
  });

  const logar = (body: unknown) =>
    fetch(`${api}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

  // Login por CPF formatado (prioritário mesmo se outro e-mail for enviado junto).
  const loginCpfPrioritario = await logar({
    cpf: "200.300.400-55",
    email: "inexistente@frotamanager.local",
    senha: "123456",
    plataforma: "WEB",
  });
  assert.equal(loginCpfPrioritario.status, 200);
  const corpoCpf = (await loginCpfPrioritario.json()) as {
    usuario: { cpf: string; role: string; senhaHash?: unknown };
  };
  assert.equal(corpoCpf.usuario.cpf, "20030040055");
  assert.equal(corpoCpf.usuario.role, "FUNCIONARIO");
  assert.equal(corpoCpf.usuario.senhaHash, undefined);

  // Login por e-mail case-insensitive e via campo identificador.
  assert.equal(
    (
      await logar({
        email: "FUNC@FROTAMANAGER.LOCAL",
        senha: "123456",
        plataforma: "web",
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await logar({
        identificador: "300.400.500-66",
        senha: "123456",
        plataforma: "MOBILE",
      })
    ).status,
    200,
  );

  // Senha inválida ou ausência de credenciais -> 401 / 400.
  assert.equal(
    (await logar({ cpf: "20030040055", senha: "errada", plataforma: "WEB" })).status,
    401,
  );
  assert.equal((await logar({ senha: "123456", plataforma: "WEB" })).status, 400);
  assert.equal((await logar({ cpf: "20030040055", senha: "123456" })).status, 400);

  // Separação estrita de plataformas:
  // MOTORISTA não entra no WEB; ADMIN e FUNCIONARIO não entram no MOBILE.
  assert.equal(
    (await logar({ cpf: "30040050066", senha: "123456", plataforma: "WEB" })).status,
    403,
  );
  assert.equal(
    (await logar({ cpf: "10020030044", senha: "123456", plataforma: "MOBILE" })).status,
    403,
  );
  assert.equal(
    (await logar({ cpf: "20030040055", senha: "123456", plataforma: "MOBILE" })).status,
    403,
  );

  // /auth/me retorna perfil autenticado sem senhaHash.
  const perfilMotorista = await fetch(`${api}/auth/me`, { headers: motorista.headers });
  assert.equal(perfilMotorista.status, 200);
  const dadosPerfil = (await perfilMotorista.json()) as {
    role: string;
    plataforma: string;
    motoristaId: string | null;
    senhaHash?: unknown;
  };
  assert.equal(dadosPerfil.role, "MOTORISTA");
  assert.equal(dadosPerfil.plataforma, "MOBILE");
  assert.equal(dadosPerfil.motoristaId, motorista.usuario.motoristaId);
  assert.equal(dadosPerfil.senhaHash, undefined);

  // Alteração da própria senha.
  assert.equal(
    (
      await fetch(`${api}/auth/senha`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...funcionario.headers },
        body: JSON.stringify({ senhaAtual: "errada", novaSenha: "novaSenha123" }),
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await fetch(`${api}/auth/senha`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...funcionario.headers },
        body: JSON.stringify({ senhaAtual: "123456", novaSenha: "novaSenha123" }),
      })
    ).status,
    204,
  );
  assert.equal(
    (await logar({ cpf: "20030040055", senha: "123456", plataforma: "WEB" })).status,
    401,
  );
  assert.equal(
    (await logar({ cpf: "20030040055", senha: "novaSenha123", plataforma: "WEB" })).status,
    200,
  );

  // Inativar funcionário revoga imediatamente o token emitido.
  assert.equal(
    (
      await fetch(`${api}/funcionarios/${funcionario.usuario.id}`, {
        method: "DELETE",
        headers: admin.headers,
      })
    ).status,
    204,
  );
  assert.equal((await fetch(`${api}/auth/me`, { headers: funcionario.headers })).status, 401);
  assert.equal(
    (await logar({ cpf: "20030040055", senha: "novaSenha123", plataforma: "WEB" })).status,
    401,
  );
});
