# API do FrotaManager

Implementa o schema PostgreSQL do domínio da frota, autenticação JWT com controle de acesso baseado em perfis (**RBAC**), separação estrita de plataformas (**Web** vs **Mobile**) e as APIs de veículos, funcionários, motoristas, manutenções, viagens, ocorrências e relatórios operacionais.

## Organização de Camadas

```text
src/
├── app.ts                 # Registro das rotas, CORS e tratamento global de erros
├── controllers/           # Leitura de req/res e delegação para DTOs e services
├── services/              # Regras de negócio, transações e consultas Prisma/SQL
├── routes/                # Mapeamento de endpoints + middlewares de Auth e RBAC
├── dtos/                  # Validação e normalização de entradas (body/query/params)
├── middlewares/           # Autenticação JWT, verificação de roles e trava de plataforma
├── utils/                 # Hash seguro de senha (scrypt) e JWT HS256 (node:crypto)
├── errors/                # Classe ErroApi para respostas padronizadas { "erro": "..." }
└── database/              # Cliente Prisma (@prisma/adapter-pg) e suporte local PGlite
```

## Verificar sem instalar um banco

Na pasta `frota-manager/api`, com Node.js 24 e npm, execute:

```sh
npm ci
npm run generate
npm run typecheck
npm test
```

Os testes iniciam um banco temporário PGlite, aplicam todas as migrações da branch e exercitam todas as rotas via HTTP (incluindo login, RBAC, isolamento `RN-04` e relatórios).

## Executar localmente com PGlite (padrão local, sem instalar banco)

Para rodar a API localmente sem instalar PostgreSQL nem Docker, execute na pasta `frota-manager/api`:

```sh
npm run dev:local
```

Esse comando inicia um PostgreSQL embarcado (PGlite) persistido em `.pglite/`, aplica automaticamente as migrações pendentes de `prisma/migrations` e sobe a API em `http://127.0.0.1:3001`. Para zerar o banco local, apague a pasta `.pglite/`.

Para popular o banco PGlite com dados iniciais (veículos, funcionários com roles e senhas, motoristas e manutenções):

```sh
npm run seed:local
# ou já subindo a API populada:
npm run dev:local -- --seed
```

## Variáveis de ambiente e PostgreSQL externo/Docker

Copie `.env.example` para `.env` na pasta `frota-manager/api` quando usar PostgreSQL externo ou Docker:

| Variável | Obrigatória | Descrição |
|---|---|---|
| `DATABASE_URL` | Sim (em `npm run dev`) | URL PostgreSQL no formato `postgresql://...` (`prisma+postgres://` não é suportada pelo `@prisma/adapter-pg`). |
| `PORT` | Não (`3001`) | Porta HTTP da API. |
| `FRONTEND_ORIGIN` | Não (`http://localhost:3000`) | Origem única padrão de CORS (compatibilidade). |
| `ALLOWED_ORIGINS` | Não | Lista separada por vírgula de origens permitidas no CORS (ex.: `http://localhost:3000,http://localhost:8081`). Requisições sem cabeçalho `Origin` (app mobile nativo, testes, curl) são permitidas. |
| `JWT_SECRET` | Sim em produção | Segredo HMAC-SHA256 para assinar os tokens JWT. Em desenvolvimento local há fallback automático. |
| `JWT_EXPIRES_IN_SECONDS` | Não | Duração do token em segundos (padrão: `28800` / 8h para Web e `86400` / 24h para Mobile). |

```sh
docker compose up -d # opcional, caso use Docker
npx prisma migrate deploy
npx prisma db seed   # opcional: popula dados iniciais
npm run dev
```

## Credenciais iniciais do Seed (modo `demo`)

Por padrão (`SEED_MODE=demo`), o `seed.ts` popula veículos, funcionários, motoristas, manutenções, viagens (concluída e agendada), ocorrência e histórico com a senha padrão **`Frota@2026`** (armazenada com hash `scrypt` na coluna `funcionarios.senha_hash`, sem sobrescrever senhas já alteradas). Em `NODE_ENV=production`, é obrigatório informar `SEED_ADMIN_PASSWORD` (ou `SEED_DEFAULT_PASSWORD`); usando `SEED_MODE=prod`, apenas o `ADMIN` inicial é criado. Veja o guia completo de testes locais em [`LOGINS_TESTE.md`](LOGINS_TESTE.md).

| Perfil (`role`) | Nome | CPF | E-mail | Plataforma permitida |
|---|---|---|---|---|
| `ADMIN` | Carlos Gestor da Frota | `00011122233` | `admin@frotamanager.com` | `WEB` |
| `FUNCIONARIO` | João Pedro Alves | `33344455566` | `joao.alves@frotamanager.com` | `WEB` |
| `MOTORISTA` | Carlos Eduardo Silva | `11122233344` | `carlos.silva@frotamanager.com` | `MOBILE` |
| `MOTORISTA` | Mariana Souza Lima | `22233344455` | `mariana.lima@frotamanager.com` | `MOBILE` |

---

## Autenticação, RBAC e Separação de Plataformas

### Regras de Acesso

1. **Identificação no login (`POST /auth/login`):** aceita **CPF** (prioritário, por ser obrigatório no banco) ou **e-mail** (ou campo genérico `identificador`), além de `senha` e `plataforma` (`"WEB"` ou `"MOBILE"`).
2. **Separação estrita Web vs Mobile:**
   - **Mobile (`plataforma: "MOBILE"`)** é exclusivo para **`MOTORISTA`** ativo (com registro ativo em `motoristas`). Tentativa de login de `ADMIN` ou `FUNCIONARIO` retorna `403 Forbidden`.
   - **Web (`plataforma: "WEB"`)** é exclusivo para **`ADMIN`** e **`FUNCIONARIO`**. Tentativa de login de `MOTORISTA` retorna `403 Forbidden`.
   - A trava de plataforma também é verificada em todas as requisições autenticadas pelo middleware `autenticar`.
3. **Perfis (Roles) dentro do model `Funcionario`:**
   - **`ADMIN` (Gestor):** permissão total em todas as rotas da API (gestão de funcionários/roles/senhas, cadastros operacionais, viagens em contingência, ocorrências, estatísticas e relatório operacional geral).
   - **`FUNCIONARIO`:** mantém cadastros e operação diária (veículos, motoristas, agendamento/cancelamento de viagens, manutenções, consulta de ocorrências, listagem de funcionários e estatísticas), mas **não** pode cadastrar, editar ou inativar funcionários (`403`) nem acessar o relatório operacional geral (`403`).
   - **`MOTORISTA`:** acesso estritamente escopado pelo `motoristaId` do token (`RN-04`) — visualiza apenas as próprias viagens (ignorando qualquer query `?motoristaId`), inicia/conclui, registra paradas/retomadas, reporta ocorrências e consulta histórico apenas das próprias viagens.
4. **Revogação imediata:** ao inativar um funcionário (`ativo = false`) ou alterar sua `role`, tokens antigos passam a ser rejeitados imediatamente com `401`.
5. **Proteção de integridade:**
   - `senhaHash` nunca é retornado em nenhum endpoint.
   - Um `ADMIN` não pode inativar a si mesmo nem remover a role do último administrador ativo (`409`).
   - Vincular um funcionário como motorista (`POST /motoristas`) atualiza automaticamente sua `role` para `MOTORISTA`, mas bloqueia vincular um `ADMIN` (`409`).

### Matriz de Permissões por Endpoint

Todas as rotas (exceto `POST /auth/login`) exigem cabeçalho `Authorization: Bearer <token>`.

| Método e caminho | `ADMIN` (Web) | `FUNCIONARIO` (Web) | `MOTORISTA` (Mobile) | Observação |
|---|:---:|:---:|:---:|---|
| `POST /auth/login` | Público | Público | Público | Valida CPF (prioritário) ou e-mail + trava `WEB`/`MOBILE`. |
| `GET /auth/me` | Sim | Sim | Sim | Perfil autenticado atual. |
| `PATCH /auth/senha` | Sim | Sim | Sim | Altera a própria senha (exige `senhaAtual`). |
| `GET /funcionarios` | Sim | Sim | Não | Leitura necessária para vincular funcionários livres ao cadastrar motoristas. |
| `POST /funcionarios` | Sim | Não | Não | Exclusivo `ADMIN`. Exige `senha` e aceita `role`. |
| `PATCH /funcionarios/{id}` | Sim | Não | Não | Exclusivo `ADMIN`. Permite alterar dados, `role` e redefinir `senha`. |
| `DELETE /funcionarios/{id}` | Sim | Não | Não | Exclusivo `ADMIN`. Inativa funcionário (e motorista vinculado) revogando acesso. |
| `GET/POST/PATCH/DELETE /veiculos` | Sim | Sim | Não | Gestão da frota (`RF-01`, `RN-03`). |
| `GET/POST/PATCH/DELETE /motoristas` | Sim | Sim | Não | Gestão de motoristas (`RF-01`). Não permite vincular `ADMIN`. |
| `GET/POST /manutencoes`, `PATCH /manutencoes/{id}/concluir` | Sim | Sim | Não | Controle de manutenções (`RF-02`). |
| `GET /viagens` | Todas | Todas | Apenas suas | Para `MOTORISTA`, filtra sempre pelo `motoristaId` do token (`RN-04`). |
| `POST /viagens`, `PATCH /viagens/{id}/cancelar` | Sim | Sim | Não | Agendamento e cancelamento (`UC-01`, `RN-01`, `RN-02`). |
| `PATCH /viagens/{id}/iniciar`, `PATCH /viagens/{id}/concluir` | Sim | Não | Apenas sua | `MOTORISTA` só altera a própria viagem (`403` caso contrário). |
| `POST /viagens/{id}/eventos` | Sim | Não | Apenas sua | `PARADA_REGISTRADA` / `VIAGEM_RETOMADA`. |
| `GET /viagens/{id}/historico` | Sim | Sim | Apenas sua | Timeline completa de auditoria da viagem. |
| `GET /ocorrencias` | Sim | Sim | Não | Listagem geral de ocorrências para o painel Web. |
| `GET /viagens/{id}/ocorrencias` | Sim | Sim | Apenas sua | Ocorrências de uma viagem específica. |
| `POST /viagens/{id}/ocorrencias` | Sim | Não | Apenas sua | Reporte de ocorrência em viagem `EM_ANDAMENTO` (`HU-01`). |
| `GET /relatorios/estatisticas` | Sim | Sim | Não | Contadores operacionais para dashboard. |
| `GET /relatorios/operacional` | Sim | Não | Não | **Exclusivo `ADMIN`** (`RF-03` / `RNF-02`). |

---

## Endpoints da API

### Autenticação (`/auth`)

| Método e caminho | Resultado |
|---|---|
| `POST /auth/login` | `200` com `{ token, tipo: "Bearer", expiraEm, usuario }`. Credenciais inválidas retornam `401`; plataforma incompatível com a role retorna `403`. |
| `GET /auth/me` | `200` com os dados do usuário autenticado (e dados de motorista, se aplicável). |
| `PATCH /auth/senha` | `204` após validar `senhaAtual` e atualizar para `novaSenha` (6 a 128 caracteres). |

Corpo para `POST /auth/login` (CPF é priorizado caso `cpf` e `email` sejam enviados juntos; também aceita `identificador`):

```json
{
  "cpf": "00011122233",
  "senha": "123456",
  "plataforma": "WEB"
}
```

Retorno de `POST /auth/login` (`200`):

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "tipo": "Bearer",
  "expiraEm": 1796265600,
  "usuario": {
    "id": "8e1d9a1c-4a62-4e7e-9c2a-1d3e5f7a9b01",
    "nome": "Carlos Gestor da Frota",
    "cpf": "00011122233",
    "email": "admin@frotamanager.local",
    "cargo": "Gestor de Frota",
    "role": "ADMIN",
    "plataforma": "WEB",
    "motoristaId": null
  }
}
```

Retorno de `GET /auth/me` (`200`):

```json
{
  "id": "a01b23c4-5d67-4e89-9012-3456789abcde",
  "nome": "Carlos Eduardo Silva",
  "cpf": "11122233344",
  "email": "carlos.silva@frotamanager.local",
  "cargo": "Motorista",
  "role": "MOTORISTA",
  "plataforma": "MOBILE",
  "inicioContrato": "2023-03-10T00:00:00.000Z",
  "criadoEm": "2026-12-01T12:00:00.000Z",
  "motoristaId": "b12c34d5-6e78-4f90-a123-456789abcdef",
  "motorista": {
    "id": "b12c34d5-6e78-4f90-a123-456789abcdef",
    "cnh": "12345678901",
    "categoriaCnh": "D",
    "status": "ATIVO"
  }
}
```

### Funcionários (`/funcionarios`)

| Método e caminho | Perfis | Resultado |
|---|---|---|
| `GET /funcionarios` | `ADMIN`, `FUNCIONARIO` | `200` e lista de funcionários ativos (sem `senhaHash`), com `role` e `possuiMotorista`. |
| `POST /funcionarios` | `ADMIN` | `201` e funcionário criado. `senha` (6–128 chars) é obrigatória; `role` padrão é `FUNCIONARIO`. |
| `PATCH /funcionarios/{id}` | `ADMIN` | `200` e funcionário atualizado. Aceita alteração de dados, `role` e redefinição de `senha`. |
| `DELETE /funcionarios/{id}` | `ADMIN` | `204` e inativação lógica (também inativa motorista vinculado e revoga o JWT). |

Corpo para `POST /funcionarios`:

```json
{
  "nome": "Ana Paula Rocha",
  "cpf": "44455566677",
  "cargo": "Auxiliar de Logística",
  "email": "ana.rocha@frotamanager.local",
  "senha": "senhaSegura123",
  "role": "FUNCIONARIO",
  "inicioContrato": "2026-12-01"
}
```

Retorno de `GET /funcionarios` (`200`):

```json
[
  {
    "id": "8e1d9a1c-4a62-4e7e-9c2a-1d3e5f7a9b01",
    "nome": "João Pedro Alves",
    "cpf": "33344455566",
    "cargo": "Auxiliar de Logística",
    "email": "joao.alves@frotamanager.local",
    "role": "FUNCIONARIO",
    "inicioContrato": "2025-02-01T00:00:00.000Z",
    "ativo": true,
    "criadoEm": "2026-12-01T12:00:00.000Z",
    "atualizadoEm": "2026-12-01T12:00:00.000Z",
    "possuiMotorista": false
  }
]
```

### Veículos (`/veiculos` — RF-01)

Perfis: `ADMIN`, `FUNCIONARIO`.

| Método e caminho | Resultado |
|---|---|
| `POST /veiculos` | `201` e veículo criado. Placa duplicada retorna `409`, inclusive se estiver inativa. |
| `GET /veiculos` | `200` e lista de veículos ativos, ordenada por ID. |
| `PATCH /veiculos/{id}` | `200` e veículo atualizado. Odômetro inferior retorna `422` (`RN-03`). |
| `DELETE /veiculos/{id}` | `204` e inativação lógica. Preserva o registro e sua placa. |

Corpo para `POST /veiculos`:

```json
{"placa":"ABC1D23","marca":"Fiat","modelo":"Uno","ano":2020,"quilometragem":12000}
```

Retorno de `GET /veiculos` (`200`):

```json
[
  {
    "id": 1,
    "placa": "ABC1D23",
    "modelo": "Strada 1.4",
    "marca": "Fiat",
    "ano": 2022,
    "quilometragem": 42500,
    "status": "DISPONIVEL",
    "ativo": true,
    "criadoEm": "2026-12-01T12:00:00.000Z",
    "atualizadoEm": "2026-12-01T12:00:00.000Z"
  }
]
```

### Motoristas (`/motoristas` — RF-01)

Perfis: `ADMIN`, `FUNCIONARIO`.

| Método e caminho | Resultado |
|---|---|
| `GET /motoristas` | `200` e lista de motoristas ativos com dados básicos do funcionário. |
| `POST /motoristas` | `201` e motorista criado, atualizando `funcionario.role` para `MOTORISTA` na mesma transação. Bloqueia vincular `ADMIN` (`409`). |
| `PATCH /motoristas/{id}` | `200` e motorista atualizado. |
| `DELETE /motoristas/{id}` | `204` e inativação lógica (bloqueia login Mobile imediatamente). |

Retorno de `GET /motoristas` (`200`):

```json
[
  {
    "id": "b12c34d5-6e78-4f90-a123-456789abcdef",
    "funcionarioId": "a01b23c4-5d67-4e89-9012-3456789abcde",
    "cnh": "12345678901",
    "categoriaCnh": "D",
    "status": "ATIVO",
    "ativo": true,
    "criadoEm": "2026-12-01T12:00:00.000Z",
    "atualizadoEm": "2026-12-01T12:00:00.000Z",
    "funcionario": {
      "nome": "Carlos Eduardo Silva",
      "cpf": "11122233344",
      "email": "carlos.silva@frotamanager.local",
      "role": "MOTORISTA"
    }
  }
]
```

### Manutenções (`/manutencoes` — RF-02)

Perfis: `ADMIN`, `FUNCIONARIO`.

| Método e caminho | Resultado |
|---|---|
| `GET /manutencoes` | `200` e lista das manutenções ativas, incluindo os dados básicos do veículo. |
| `POST /manutencoes` | `201` e manutenção criada. Exige veículo disponível; o veículo passa para `EM_MANUTENCAO`. |
| `PATCH /manutencoes/{id}/concluir` | `200` e manutenção concluída; o veículo volta para `DISPONIVEL`. |

Corpo para `POST /manutencoes`:

```json
{
  "placa": "ABC1D23",
  "tipo": "PREVENTIVA",
  "dataInicio": "2026-11-27T13:00:00.000Z",
  "previsaoTermino": "2026-11-28T13:00:00.000Z",
  "observacoes": "Revisão programada"
}
```

Retorno de `GET /manutencoes` (`200`):

```json
[
  {
    "id": "00000000-0000-4000-8000-000000000001",
    "veiculoId": 3,
    "tipo": "PREVENTIVA",
    "status": "EM_ANDAMENTO",
    "dataInicio": "2026-11-28T12:00:00.000Z",
    "previsaoTermino": "2026-12-03T18:00:00.000Z",
    "concluidaEm": null,
    "observacoes": "Revisão periódica de 80.000 km e troca de filtros.",
    "ativo": true,
    "criadoEm": "2026-11-28T12:00:00.000Z",
    "atualizadoEm": "2026-11-28T12:00:00.000Z",
    "veiculo": {
      "placa": "GHI3F45",
      "modelo": "S10 LT",
      "marca": "Chevrolet",
      "status": "EM_MANUTENCAO"
    }
  }
]
```

Retorno de `POST /manutencoes` (`201`) e `PATCH /manutencoes/{id}/concluir` (`200` — exemplo após conclusão):

```json
{
  "id": "00000000-0000-4000-8000-000000000001",
  "veiculoId": 3,
  "tipo": "PREVENTIVA",
  "status": "CONCLUIDA",
  "dataInicio": "2026-11-28T12:00:00.000Z",
  "previsaoTermino": "2026-12-03T18:00:00.000Z",
  "concluidaEm": "2026-12-02T15:30:00.000Z",
  "observacoes": "Revisão periódica de 80.000 km e troca de filtros.",
  "ativo": true,
  "criadoEm": "2026-11-28T12:00:00.000Z",
  "atualizadoEm": "2026-12-02T15:30:00.000Z",
  "veiculo": {
    "placa": "GHI3F45",
    "modelo": "S10 LT",
    "marca": "Chevrolet",
    "status": "DISPONIVEL"
  }
}
```

### Viagens (`/viagens` — UC-01, RN-01 a RN-04)

| Método e caminho | Perfis | Resultado |
|---|---|---|
| `GET /viagens` | `ADMIN`, `FUNCIONARIO`, `MOTORISTA` | `200` e lista das viagens ativas (com resumo do `veiculo`) ordenadas por `dataSaida`. `ADMIN`/`FUNCIONARIO` podem filtrar via `?motoristaId={uuid}`; `MOTORISTA` recebe sempre apenas as próprias viagens (`RN-04`). |
| `POST /viagens` | `ADMIN`, `FUNCIONARIO` | `201` e viagem agendada. Valida disponibilidade, conflito (`RN-01`) e manutenção (`RN-02`) em transação com `FOR UPDATE`. |
| `PATCH /viagens/{id}/iniciar` | `ADMIN`, `MOTORISTA` (própria) | `200` e viagem em `EM_ANDAMENTO`. Exige `odometroSaida` (`RN-03`); veículo passa para `EM_VIAGEM`. |
| `PATCH /viagens/{id}/concluir` | `ADMIN`, `MOTORISTA` (própria) | `200` e viagem em `CONCLUIDA`. Exige `odometroChegada` (`RN-03`); veículo volta para `DISPONIVEL`. |
| `PATCH /viagens/{id}/cancelar` | `ADMIN`, `FUNCIONARIO` | `200` e viagem em `CANCELADA` (apenas para viagens `AGENDADA`). |
| `GET /viagens/{id}/historico` | `ADMIN`, `FUNCIONARIO`, `MOTORISTA` (própria) | `200` e eventos cronológicos de auditoria (incluindo `autor: { id, role }`). |
| `POST /viagens/{id}/eventos` | `ADMIN`, `MOTORISTA` (própria) | `201` e evento manual (`PARADA_REGISTRADA` ou `VIAGEM_RETOMADA`) registrado em viagem `EM_ANDAMENTO`. |

Retorno de `GET /viagens` (`200` — campos decimais de odômetro são serializados como string pelo Prisma):

```json
[
  {
    "id": "c45d67e8-9f01-4a23-b456-7890abcdef12",
    "veiculoId": 1,
    "motoristaId": "b12c34d5-6e78-4f90-a123-456789abcdef",
    "origem": "Palmas",
    "destino": "Porto Nacional",
    "dataSaida": "2026-12-01T12:00:00.000Z",
    "previsaoChegada": "2026-12-01T13:00:00.000Z",
    "chegadaReal": null,
    "odometroSaida": "42500",
    "odometroChegada": null,
    "status": "EM_ANDAMENTO",
    "ativo": true,
    "criadoEm": "2026-12-01T11:30:00.000Z",
    "atualizadoEm": "2026-12-01T12:00:00.000Z",
    "veiculo": {
      "id": 1,
      "placa": "ABC1D23",
      "marca": "Fiat",
      "modelo": "Strada 1.4",
      "status": "EM_VIAGEM",
      "odometroAtual": "42500"
    }
  }
]
```

Retorno de `GET /viagens/{id}/historico` (`200`):

```json
[
  {
    "id": "d56e78f9-0a12-4b34-c567-890abcdef123",
    "viagemId": "c45d67e8-9f01-4a23-b456-7890abcdef12",
    "evento": "INICIADA",
    "dados": {
      "viagem": {
        "id": "c45d67e8-9f01-4a23-b456-7890abcdef12",
        "veiculoId": 1,
        "motoristaId": "b12c34d5-6e78-4f90-a123-456789abcdef",
        "origem": "Palmas",
        "destino": "Porto Nacional",
        "dataSaida": "2026-12-01T12:00:00.000Z",
        "previsaoChegada": "2026-12-01T13:00:00.000Z",
        "chegadaReal": null,
        "odometroSaida": 42500,
        "odometroChegada": null,
        "status": "EM_ANDAMENTO"
      },
      "detalhes": {},
      "autor": {
        "id": "a01b23c4-5d67-4e89-9012-3456789abcde",
        "role": "MOTORISTA"
      }
    },
    "ativo": true,
    "criadoEm": "2026-12-01T12:00:00.000Z"
  }
]
```

### Ocorrências (`/ocorrencias` e `/viagens/{id}/ocorrencias` — HU-01)

| Método e caminho | Perfis | Resultado |
|---|---|---|
| `GET /ocorrencias` | `ADMIN`, `FUNCIONARIO` | `200` e listagem geral das ocorrências ativas com dados da viagem, veículo e motorista. |
| `GET /viagens/{id}/ocorrencias` | `ADMIN`, `FUNCIONARIO`, `MOTORISTA` (própria) | `200` e lista das ocorrências ativas da viagem (`criadoEm` desc). |
| `POST /viagens/{id}/ocorrencias` | `ADMIN`, `MOTORISTA` (própria) | `201` e ocorrência registrada em viagem `EM_ANDAMENTO`, também gravada no `HistoricoViagem`. |

Corpo para `POST /viagens/{id}/ocorrencias`:

```json
{
  "tipo": "Pneu",
  "descricao": "Pneu furado no km 42"
}
```

Retorno de `GET /ocorrencias` (`200`):

```json
[
  {
    "id": "e67f89a0-1b23-4c45-d678-90abcdef1234",
    "viagemId": "c45d67e8-9f01-4a23-b456-7890abcdef12",
    "tipo": "Pneu",
    "descricao": "Pneu furado no km 42",
    "ativo": true,
    "criadoEm": "2026-12-01T12:25:00.000Z",
    "viagem": {
      "id": "c45d67e8-9f01-4a23-b456-7890abcdef12",
      "origem": "Palmas",
      "destino": "Porto Nacional",
      "status": "EM_ANDAMENTO",
      "dataSaida": "2026-12-01T12:00:00.000Z",
      "veiculo": {
        "id": 1,
        "placa": "ABC1D23",
        "marca": "Fiat",
        "modelo": "Strada 1.4"
      },
      "motorista": {
        "id": "b12c34d5-6e78-4f90-a123-456789abcdef",
        "funcionario": {
          "nome": "Carlos Eduardo Silva",
          "cpf": "11122233344"
        }
      }
    }
  }
]
```

Retorno de `GET /viagens/{id}/ocorrencias` (`200`):

```json
[
  {
    "id": "e67f89a0-1b23-4c45-d678-90abcdef1234",
    "viagemId": "c45d67e8-9f01-4a23-b456-7890abcdef12",
    "tipo": "Pneu",
    "descricao": "Pneu furado no km 42",
    "ativo": true,
    "criadoEm": "2026-12-01T12:25:00.000Z"
  }
]
```

Retorno de `POST /viagens/{id}/ocorrencias` (`201`):

```json
{
  "id": "e67f89a0-1b23-4c45-d678-90abcdef1234",
  "viagemId": "c45d67e8-9f01-4a23-b456-7890abcdef12",
  "tipo": "Pneu",
  "descricao": "Pneu furado no km 42",
  "ativo": true,
  "criadoEm": "2026-12-01T12:25:00.000Z"
}
```

### Relatórios e Estatísticas (`/relatorios` — RF-03)

| Método e caminho | Perfis | Resultado |
|---|---|---|
| `GET /relatorios/estatisticas` | `ADMIN`, `FUNCIONARIO` | `200` com indicadores consolidados para o dashboard (frota por status, motoristas ativos, viagens por status, manutenções e total de ocorrências). |
| `GET /relatorios/operacional` | **`ADMIN` (exclusivo)** | `200` com relatório geral consolidado via agregação SQL no PostgreSQL (`RNF-02`): resumo total e detalhamento por veículo (viagens, quilometragem percorrida, manutenções preventivas/corretivas e ocorrências). |

Retorno de `GET /relatorios/estatisticas` (`200`):

```json
{
  "frota": {
    "totalAtivos": 4,
    "disponiveis": 3,
    "emViagem": 0,
    "emManutencao": 1
  },
  "motoristas": {
    "totalAtivos": 2
  },
  "viagens": {
    "total": 3,
    "agendadas": 1,
    "emAndamento": 0,
    "concluidas": 2,
    "canceladas": 0
  },
  "manutencoes": {
    "abertas": 1,
    "agendadas": 0,
    "emAndamento": 1,
    "concluidas": 1,
    "canceladas": 0
  },
  "ocorrencias": {
    "total": 1
  }
}
```

Parâmetros de consulta opcionais em `GET /relatorios/operacional`:
- `dataInicio`: data `AAAA-MM-DD` (início do dia UTC) ou ISO 8601 com fuso.
- `dataFim`: data `AAAA-MM-DD` (fim do dia UTC) ou ISO 8601 com fuso. Se `dataFim < dataInicio`, retorna `400`.
- `veiculoId`: ID numérico inteiro do veículo.
- `placa`: placa do veículo (com ou sem hífen). Veículo inexistente retorna `404`.

Exemplo de consulta:

```text
GET /relatorios/operacional?dataInicio=2026-11-01&dataFim=2026-11-30&placa=ABC1D23
Authorization: Bearer <token-admin>
```

Retorno de `GET /relatorios/operacional` (`200`):

```json
{
  "periodo": {
    "dataInicio": "2026-11-01T00:00:00.000Z",
    "dataFim": "2026-11-30T23:59:59.999Z"
  },
  "resumo": {
    "totalVeiculos": 1,
    "totalViagens": 2,
    "viagensConcluidas": 2,
    "viagensEmAndamento": 0,
    "viagensAgendadas": 0,
    "viagensCanceladas": 0,
    "quilometragemTotalPercorrida": 200,
    "totalManutencoes": 1,
    "totalOcorrencias": 1
  },
  "porVeiculo": [
    {
      "veiculoId": 1,
      "placa": "ABC1D23",
      "marca": "Fiat",
      "modelo": "Strada 1.4",
      "ano": 2022,
      "status": "DISPONIVEL",
      "odometroAtual": 42700,
      "totalViagens": 2,
      "viagensConcluidas": 2,
      "viagensEmAndamento": 0,
      "viagensAgendadas": 0,
      "viagensCanceladas": 0,
      "quilometragemPercorrida": 200,
      "manutencoes": {
        "total": 1,
        "preventivas": 1,
        "corretivas": 0,
        "concluidas": 1
      },
      "totalOcorrencias": 1
    }
  ]
}
```
