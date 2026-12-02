# Logins e Guia Rápido para Testar as Rotas (Local e Implantação)

Este arquivo reúne as credenciais criadas pelo `prisma/seed.ts` e os comandos para testar a API localmente (com o painel Web na `develop`) e depois na nuvem (**Render + Supabase**).

---

## 1. Como subir e popular localmente (sem precisar instalar PostgreSQL)

Na pasta `frota-manager/api`:

```bash
npm ci
npm run generate
npm run dev:local -- --seed
```

- A API sobe em **`http://127.0.0.1:3001`** usando PGlite local (`.pglite/`).
- Se você já tinha rodado a seed antiga (com senha `123456` / `.local`) e quiser resetar o banco local com os novos dados, apague a pasta `.pglite/` antes de subir:
  ```bash
  rm -rf .pglite
  npm run dev:local -- --seed
  ```
- Na pasta `frota-manager/web`, basta rodar `npm run dev` (o frontend já aponta por padrão para `http://127.0.0.1:3001`, ou configure `NEXT_PUBLIC_API_URL=http://127.0.0.1:3001` no `.env.local`).

---

## 2. Logins prontos para testar (modo `demo`)

> **Senha padrão (ambiente local/demo):** `Frota@2026`
> O login aceita **CPF** (com ou sem pontuação) **ou e-mail**.

| Perfil (`role`) | Nome | CPF | E-mail | Senha | Plataforma | Permissões principais |
|---|---|---|---|---|---|---|
| **`ADMIN`** | Carlos Gestor da Frota | `00011122233` | `admin@frotamanager.com` | `Frota@2026` | **`WEB`** | Acesso total (inclusive CRUD de funcionários e `GET /relatorios/operacional`). |
| **`FUNCIONARIO`** | João Pedro Alves | `33344455566` | `joao.alves@frotamanager.com` | `Frota@2026` | **`WEB`** | Veículos, motoristas, manutenções, agendar/cancelar viagens, ocorrências e estatísticas. Recebe `403` em `/funcionarios` (escrita) e `/relatorios/operacional`. |
| **`MOTORISTA`** | Carlos Eduardo Silva | `11122233344` | `carlos.silva@frotamanager.com` | `Frota@2026` | **`MOBILE`** | Apenas suas viagens (`RN-04`). Já tem 1 viagem **CONCLUÍDA** com histórico e ocorrência. Recebe `403` se tentar logar no `WEB`. |
| **`MOTORISTA`** | Mariana Souza Lima | `22233344455` | `mariana.lima@frotamanager.com` | `Frota@2026` | **`MOBILE`** | Apenas suas viagens (`RN-04`). Já tem 1 viagem **AGENDADA** pronta para iniciar/concluir. Recebe `403` se tentar logar no `WEB`. |

---

## 3. Dados e IDs fixos criados pela Seed

| Recurso | Placa / ID | Estado inicial | Útil para testar |
|---|---|---|---|
| Veículo 1 | `ABC1D23` (Fiat Strada 1.4) | `DISPONIVEL` — `42500 km` | Agendar viagem / abrir manutenção |
| Veículo 2 | `DEF2E34` (VW Saveiro Robust) | `DISPONIVEL` — `18300 km` | Vinculado à viagem agendada da Mariana |
| Veículo 3 | `GHI3F45` (Chevrolet S10 LT) | `EM_MANUTENCAO` — `78900 km` | Concluir manutenção em andamento |
| Veículo 4 | `JKL4G56` (Renault Master Furgão) | `DISPONIVEL` — `9400 km` | Já aparece com `200 km` no relatório operacional |
| Manutenção ativa | `00000000-0000-4000-8000-000000000001` | `EM_ANDAMENTO` (`GHI3F45`) | `PATCH /manutencoes/{id}/concluir` |
| Viagem concluída | `00000000-0000-4000-8000-000000000101` | `CONCLUIDA` (Carlos, `200 km`) | `GET /viagens/{id}/historico` e `/ocorrencias` |
| Viagem agendada | `00000000-0000-4000-8000-000000000102` | `AGENDADA` (Mariana, `DEF2E34`) | `PATCH /viagens/{id}/iniciar` → `concluir` |

---

## 4. Comandos prontos para testar as rotas localmente (`curl`)

```bash
export API="http://127.0.0.1:3001"
```
*(Quando subir no Render, basta trocar `API` para `https://seu-servico.onrender.com`.)*

### 4.1 Health checks
```bash
curl -i "$API/health"
curl -i "$API/health/db"
```

### 4.2 Fazer login e guardar os tokens
```bash
# ADMIN (WEB)
TOKEN_ADMIN=$(curl -s -X POST "$API/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"cpf":"00011122233","senha":"Frota@2026","plataforma":"WEB"}' \
  | node -e "console.log(JSON.parse(require('fs').readFileSync(0,'utf8')).token)")

# FUNCIONARIO (WEB)
TOKEN_FUNC=$(curl -s -X POST "$API/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"joao.alves@frotamanager.com","senha":"Frota@2026","plataforma":"WEB"}' \
  | node -e "console.log(JSON.parse(require('fs').readFileSync(0,'utf8')).token)")

# MOTORISTA Mariana (MOBILE)
TOKEN_MOT=$(curl -s -X POST "$API/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"cpf":"22233344455","senha":"Frota@2026","plataforma":"MOBILE"}' \
  | node -e "console.log(JSON.parse(require('fs').readFileSync(0,'utf8')).token)")
```

### 4.3 Validar bloqueio de plataforma (`403`)
```bash
# Motorista no WEB -> 403
curl -i -X POST "$API/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"cpf":"22233344455","senha":"Frota@2026","plataforma":"WEB"}'

# Admin no MOBILE -> 403
curl -i -X POST "$API/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"cpf":"00011122233","senha":"Frota@2026","plataforma":"MOBILE"}'
```

### 4.4 Testar endpoints do Painel Web (`ADMIN` / `FUNCIONARIO`)
```bash
curl -s "$API/auth/me" -H "Authorization: Bearer $TOKEN_ADMIN"
curl -s "$API/veiculos" -H "Authorization: Bearer $TOKEN_ADMIN"
curl -s "$API/funcionarios" -H "Authorization: Bearer $TOKEN_ADMIN"
curl -s "$API/motoristas" -H "Authorization: Bearer $TOKEN_ADMIN"
curl -s "$API/manutencoes" -H "Authorization: Bearer $TOKEN_ADMIN"
curl -s "$API/ocorrencias" -H "Authorization: Bearer $TOKEN_ADMIN"
curl -s "$API/relatorios/estatisticas" -H "Authorization: Bearer $TOKEN_FUNC"

# Relatório operacional: 200 para ADMIN, 403 para FUNCIONARIO
curl -s "$API/relatorios/operacional" -H "Authorization: Bearer $TOKEN_ADMIN"
curl -i "$API/relatorios/operacional" -H "Authorization: Bearer $TOKEN_FUNC"
```

### 4.5 Testar fluxo completo de viagem (`MOBILE` — Mariana)
```bash
# 1) Ver apenas suas viagens (RN-04)
curl -s "$API/viagens" -H "Authorization: Bearer $TOKEN_MOT"

# 2) Iniciar viagem agendada (DEF2E34 está com 18300 km)
curl -i -X PATCH "$API/viagens/00000000-0000-4000-8000-000000000102/iniciar" \
  -H "Authorization: Bearer $TOKEN_MOT" \
  -H "Content-Type: application/json" \
  -d '{"odometroSaida":18300}'

# 3) Registrar parada e ocorrência em andamento
curl -i -X POST "$API/viagens/00000000-0000-4000-8000-000000000102/eventos" \
  -H "Authorization: Bearer $TOKEN_MOT" \
  -H "Content-Type: application/json" \
  -d '{"evento":"PARADA_REGISTRADA","local":"Posto KM 30","observacao":"Abastecimento"}'

curl -i -X POST "$API/viagens/00000000-0000-4000-8000-000000000102/ocorrencias" \
  -H "Authorization: Bearer $TOKEN_MOT" \
  -H "Content-Type: application/json" \
  -d '{"tipo":"Chuva forte","descricao":"Trecho com pista molhada"}'

# 4) Concluir viagem (odômetro de chegada obrigatório >= 18300)
curl -i -X PATCH "$API/viagens/00000000-0000-4000-8000-000000000102/concluir" \
  -H "Authorization: Bearer $TOKEN_MOT" \
  -H "Content-Type: application/json" \
  -d '{"odometroChegada":18365}'

# 5) Consultar histórico completo da viagem
curl -s "$API/viagens/00000000-0000-4000-8000-000000000102/historico" \
  -H "Authorization: Bearer $TOKEN_MOT"
```

---

## 5. Quando for implantar no Supabase

- **Modo `demo` (para testar/apresentar todas as telas com dados prontos):**
  ```bash
  DATABASE_URL="<URL_SESSION_POOLER_SUPABASE>?sslmode=require" \
  SEED_MODE=demo \
  SEED_DEFAULT_PASSWORD="Frota@2026" \
  npx prisma db seed
  ```
- **Modo `prod` (banco limpo, cria apenas o `ADMIN` inicial com senha forte obrigatória):**
  ```bash
  NODE_ENV=production \
  DATABASE_URL="<URL_SESSION_POOLER_SUPABASE>?sslmode=require" \
  SEED_MODE=prod \
  SEED_ADMIN_EMAIL="admin@suaempresa.com" \
  SEED_ADMIN_PASSWORD="SuaSenhaForteAqui!" \
  npx prisma db seed
  ```
- O seed é **idempotente** e **não sobrescreve senhas** que já foram alteradas pelos usuários.
