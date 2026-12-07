# FrotaManager — Sistema de Gerenciamento de Frota

[![CI](https://github.com/Xidalin/FrotaManager/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Xidalin/FrotaManager/actions/workflows/ci.yml)
[![CD - Produção](https://github.com/Xidalin/FrotaManager/actions/workflows/cd.yml/badge.svg?branch=main)](https://github.com/Xidalin/FrotaManager/actions/workflows/cd.yml)

Sistema completo para controle centralizado de veículos, funcionários, motoristas, viagens, manutenções, ocorrências e relatórios operacionais, desenvolvido na disciplina de **Engenharia de Software** com arquitetura em monorepo (**API REST**, **Painel Web** e **App Mobile Android**) e esteira automatizada de **CI/CD**.

---

## Ambientes em Produção

| Serviço | Plataforma | Link |
|---|---|---|
| **Painel Web (Gestor e Funcionário)** | Vercel | https://frotamanager-z78r-ruby.vercel.app/login |
| **API REST (Backend)** | Render | https://frotamanager-api-p8z8.onrender.com |
| **Health Check da API** | Render | https://frotamanager-api-p8z8.onrender.com/health |
| **Health Check do Banco** | Render + Supabase | https://frotamanager-api-p8z8.onrender.com/health/db |
| **Aplicativo Mobile (Motorista)** | Android (Kotlin / Compose) | [`frota-manager/mobile/`](frota-manager/mobile/README.md) |

> **Disponibilidade contínua:** a API no **Render** e o banco de dados no **Supabase** contam com monitores ativos de *health check* (`/health` e `/health/db`) para manter os serviços acordados e disponíveis continuamente (sem pausa por inatividade). Como camada extra de resiliência em reinícios ou redeploys, o painel Web e o app Android também exibem feedback de reconexão automática.

---

## Funcionalidades Implementadas

- **Autenticação JWT, RBAC e Separação de Plataformas:**
  - `ADMIN` e `FUNCIONARIO` acessam exclusivamente o **Painel Web** (`plataforma: "WEB"`).
  - `MOTORISTA` acessa exclusivamente o **App Mobile Android** (`plataforma: "MOBILE"`), com isolamento estrito às próprias viagens (`RN-04`).
- **RF-01 — Cadastro de Veículos, Funcionários e Motoristas:** CRUD completo com validação de unicidade (placa, CPF, e-mail, CNH) e inativação lógica (`ativo = false`).
- **UC-01 — Agendamento e Ciclo de Vida de Viagens:** controle transacional (`FOR UPDATE`) impedindo conflito de alocação (`RN-01`), bloqueio de veículos em manutenção (`RN-02`), controle de odômetro sem regressão (`RN-03`) e linha do tempo de auditoria (`HistoricoViagem`).
- **RF-02 — Manutenções Preventivas e Corretivas:** abertura e conclusão com transição automática de status do veículo (`DISPONIVEL` ↔ `EM_MANUTENCAO`).
- **HU-01 — Aplicativo do Motorista e Ocorrências:** visualização das próprias viagens, início/conclusão com odômetro, reporte de ocorrências em viagens `EM_ANDAMENTO` e consulta de perfil.
- **RF-03 — Dashboard e Relatórios Operacionais:** indicadores consolidados em tempo real e relatório operacional por período/veículo com agregação SQL no PostgreSQL (`RNF-02`), exclusivo para `ADMIN`.

---

## Esteira de CI/CD

O repositório utiliza **Branch Protection na `main`** (Pull Request obrigatório + 3 checks de CI verdes antes do merge) e **2 workflows no GitHub Actions**:

```mermaid
flowchart LR
    PR["Push / Pull Request"] --> CI["CI (.github/workflows/ci.yml)"]
    CI --> API_CI["Backend: build + typecheck + 8 testes HTTP"]
    CI --> WEB_CI["Frontend: ESLint + Next.js build"]
    CI --> DOC_CI["Docker: validação do Dockerfile da API"]
    API_CI & WEB_CI & DOC_CI --> MERGE["Merge na main"]
    MERGE --> CD1["CD 1: Supabase (prisma migrate deploy)"]
    CD1 --> CD2["CD 2: Render Deploy Hook + Smoke Test (/health/db)"]
    CD2 --> CD3["CD 3: Vercel Deploy Hook + Smoke Test (/login)"]
```

| Etapa | Workflow / Plataforma | O que valida e entrega |
|---|---|---|
| **CI — Backend (API)** | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | Instala dependências, gera Prisma Client, compila TypeScript (`build` e `typecheck`) e executa as 8 suítes de testes HTTP com banco PGlite em memória. |
| **CI — Frontend (Web)** | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | Executa `ESLint` e valida o build de produção do Next.js. |
| **CI — Docker** | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | Valida o build multi-stage do [`Dockerfile`](frota-manager/api/Dockerfile) da API. |
| **Preview Deploys (PRs)** | Vercel (integração Git) | Gera URL temporária de preview automaticamente em cada Pull Request para validação visual antes do merge. |
| **CD — 1. Banco de Dados** | [`.github/workflows/cd.yml`](.github/workflows/cd.yml) | Após o CI passar na `main`, aplica migrations pendentes no **Supabase** via `prisma migrate deploy` (Session Pooler) e valida `prisma migrate status`. |
| **CD — 2. Backend (API)** | [`.github/workflows/cd.yml`](.github/workflows/cd.yml) + Render | Aciona o Deploy Hook do **Render**, aguarda a API responder `200 OK` em `/health` (expondo o hash `commit` implantado) e `/health/db`, e registra o deployment no ambiente `production-api`. |
| **CD — 3. Frontend (Web)** | [`.github/workflows/cd.yml`](.github/workflows/cd.yml) + Vercel | Aciona o Deploy Hook da **Vercel**, valida `HTTP 200` em `/login` e registra o deployment no ambiente `production-web`. |

> O histórico completo das execuções pode ser auditado na aba **Actions** e no painel lateral **Deployments** do repositório no GitHub. O pipeline de CD utiliza apenas os secrets de infraestrutura Web/Backend (`SUPABASE_DATABASE_URL`, `RENDER_DEPLOY_HOOK_URL` e `VERCEL_DEPLOY_HOOK_URL`); o **App Mobile Android** não requer secrets no GitHub Actions e tem o APK gerado diretamente via Gradle (`-Pfrota.apiUrl=...`).

---

## Estrutura do Monorepo e Stack

```text
FrotaManager/
├── .github/workflows/
│   ├── ci.yml                  # Pipeline de Integração Contínua (API, Web e Docker)
│   └── cd.yml                  # Pipeline de Entrega Contínua (Supabase → Render → Vercel)
├── frota-manager/
│   ├── api/                    # Node.js 22, Express 5, TypeScript, Prisma 7, PostgreSQL (Supabase / PGlite)
│   ├── web/                    # Next.js 16, React 19, TypeScript, Tailwind CSS 4, shadcn/ui (Vercel)
│   └── mobile/                 # Android nativo: Kotlin 2.2, Jetpack Compose, Retrofit 2, Gradle 9.6
├── diagrams/                   # Diagramas Mermaid (domínio, dados, estados, atividade e sequência)
├── DESCOBERTA.md               # Descoberta do problema, personas, escopo e riscos
├── REQUISITOS.md               # RF, RNF, HU-01, UC-01 e regras de negócio (RN-01 a RN-04)
├── PROJETO.md                  # Modelo de domínio e modelo relacional de dados
├── arquitetura.md              # Arquitetura em camadas, responsabilidades e decisões (D-01 a D-05)
├── PROCESSO.md                 # Modelo de processo e Definição de Pronto (DoD)
└── CONTRIBUTING.md             # Convenções de branches, commits e revisão de PRs
```

---

## Como Executar Localmente

### 1. Backend (API — sem precisar instalar PostgreSQL)
```bash
cd frota-manager/api
npm ci
npm run generate
npm run dev:local -- --seed
```
- Sobe em `http://127.0.0.1:3001` com PostgreSQL embarcado (**PGlite**) já populado.
- Para rodar os testes automatizados da API: `npm test` (mais detalhes em [`frota-manager/api/README.md`](frota-manager/api/README.md) e [`LOGINS_TESTE.md`](frota-manager/api/LOGINS_TESTE.md)).

### 2. Frontend (Painel Web)
```bash
cd frota-manager/web
npm ci
npm run dev
```
- Sobe em `http://localhost:3000` apontando para `http://127.0.0.1:3001` (ou configure `NEXT_PUBLIC_API_URL` em `.env.local`).

### 3. Aplicativo Mobile (Android)
```bash
cd frota-manager/mobile
./gradlew testDebugUnitTest
./gradlew assembleDebug
```
- Para gerar o APK apontando para a API em produção no Render:
  ```bash
  ./gradlew assembleRelease -Pfrota.apiUrl=https://frotamanager-api-p8z8.onrender.com/
  ```
- Guia completo de emulador, instalação via USB e assinatura em [`frota-manager/mobile/README.md`](frota-manager/mobile/README.md).

---

## Credenciais de Teste (Seed `demo`)

Senha padrão em ambiente local/demo: **`Frota@2026`** *(aceita CPF ou e-mail)*.

| Perfil (`role`) | Nome | CPF | E-mail | Plataforma |
|---|---|---|---|---|
| `ADMIN` | Carlos Gestor da Frota | `00011122233` | `admin@frotamanager.com` | **Web** |
| `FUNCIONARIO` | João Pedro Alves | `33344455566` | `joao.alves@frotamanager.com` | **Web** |
| `MOTORISTA` | Mariana Souza Lima | `22233344455` | `mariana.lima@frotamanager.com` | **Mobile** |
| `MOTORISTA` | Carlos Eduardo Silva | `11122233344` | `carlos.silva@frotamanager.com` | **Mobile** |

---

## Participantes

1. Guilherme da Silva Santos
2. Paulo Henrique Maciel Siqueira
3. Ricardo Rocha Alves
4. Rickelme Figueira Sousa
5. Tiago Abreu Marques
