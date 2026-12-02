# API de veículos do FrotaManager

Implementa o schema PostgreSQL do domínio da frota e as APIs de veículos, funcionários, motoristas, manutenções, viagens e ocorrências. O serviço escuta em 127.0.0.1 para desenvolvimento local. A autenticação dos perfis de gestor e motorista está pendente.

## Verificar sem instalar um banco

Na pasta `frota-manager/api`, com Node.js 24 e npm, execute:

```sh
npm ci
npm run generate
npm run typecheck
npm test
```

Os testes iniciam um banco temporário PGlite, aplicam todas as migrações da branch e exercitam as rotas via HTTP.

## Executar localmente com PGlite (padrão local, sem instalar banco)

Para rodar a API localmente sem instalar PostgreSQL nem Docker, execute na pasta `frota-manager/api`:

```sh
npm run dev:local
```

Esse comando inicia um PostgreSQL embarcado (PGlite) persistido em `.pglite/`, aplica automaticamente as migrações pendentes de `prisma/migrations` e sobe a API em `http://127.0.0.1:3001`. Para zerar o banco local, apague a pasta `.pglite/`.

Para popular o banco PGlite com dados iniciais (veículos, funcionários, motoristas e manutenções):

```sh
npm run seed:local
# ou já subindo a API populada:
npm run dev:local -- --seed
```

## Opcional: executar com PostgreSQL externo ou Docker

A equipe utiliza PostgreSQL com Prisma (inclusive em produção/nuvem). Caso prefira rodar com um PostgreSQL externo ou via Docker, copie `.env.example` para `.env` nesta pasta e configure `DATABASE_URL` no formato padrão `postgresql://...` (URLs `prisma+postgres://` não são suportadas pelo `@prisma/adapter-pg`). Nunca use credenciais reais em `.env.example` nem aplique migrações em bancos compartilhados sem autorização.

```sh
docker compose up -d # opcional, caso use Docker
npx prisma migrate deploy
npx prisma db seed   # opcional: popula dados iniciais
npm run dev
```

As viagens têm índices por veículo/motorista, horário de saída e situação para apoiar consultas de disponibilidade e relatórios. A sobreposição de intervalos de viagens não é garantida por índices comuns; a RN-01 deve ser verificada pela camada de serviço/backend, dentro de uma transação.

Base local: `http://127.0.0.1:3001`. O navegador pode consumir a API a partir de `http://localhost:3000` (ajustável por `FRONTEND_ORIGIN`).

## Veículos

| Método e caminho | Resultado |
|---|---|
| POST /veiculos | 201 e veículo criado. Placa duplicada retorna 409, inclusive se estiver inativa. |
| GET /veiculos | 200 e lista de veículos ativos, ordenada por ID. |
| PATCH /veiculos/{id} | 200 e veículo atualizado. Aceita um ou mais campos do cadastro. Odômetro inferior retorna 422. |
| DELETE /veiculos/{id} | 204 e inativação lógica. Preserva o registro e sua placa. |

Corpo para POST (Content-Type: application/json):

```json
{"placa":"ABC1D23","marca":"Fiat","modelo":"Uno","ano":2020,"quilometragem":12000}
```

Campos inválidos retornam 400. Edição e inativação de um ID inexistente ou inativo retornam 404.

## Manutenções (RF-02)

| Método e caminho | Resultado |
|---|---|
| GET /manutencoes | 200 e lista das manutenções ativas, incluindo os dados básicos do veículo. |
| POST /manutencoes | 201 e manutenção criada. Exige veículo disponível; o veículo passa para `EM_MANUTENCAO`. |
| PATCH /manutencoes/{id}/concluir | 200 e manutenção concluída; o veículo volta para `DISPONIVEL`. |

Corpo para POST (Content-Type: application/json):

```json
{
  "placa": "ABC1D23",
  "tipo": "PREVENTIVA",
  "dataInicio": "2026-11-27T13:00:00.000Z",
  "previsaoTermino": "2026-11-28T13:00:00.000Z",
  "observacoes": "Revisão programada"
}
```

Placa, tipo e datas são obrigatórios; observações são opcionais. Datas inválidas ou previsão de término anterior ao início retornam 400. Veículo inexistente retorna 404; veículo indisponível retorna 409.

## Viagens (UC-01)

| Método e caminho | Resultado |
|---|---|
| GET /viagens | 200 e lista das viagens ativas ordenadas por `dataSaida`. Aceita filtro opcional `?motoristaId={uuid}`. |
| POST /viagens | 201 e viagem agendada. Verifica disponibilidade do veículo/motorista e conflito de agenda na mesma transação (`RN-01`, `RN-02`). |
| PATCH /viagens/{id}/iniciar | 200 e viagem em andamento (`EM_ANDAMENTO`). Exige `odometroSaida`; o veículo passa para `EM_VIAGEM`. |
| PATCH /viagens/{id}/concluir | 200 e viagem concluída (`CONCLUIDA`). Exige `odometroChegada`; o veículo volta para `DISPONIVEL`. |
| PATCH /viagens/{id}/cancelar | 200 e viagem cancelada (`CANCELADA`), válida apenas para viagens em `AGENDADA`. |

Corpo para POST (Content-Type: application/json):

```json
{
  "veiculoId": 1,
  "motoristaId": "00000000-0000-0000-0000-000000000000",
  "origem": "Palmas",
  "destino": "Porto Nacional",
  "dataSaida": "2026-12-01T12:00:00Z",
  "previsaoChegada": "2026-12-01T13:00:00Z"
}
```

Corpo para `PATCH /viagens/{id}/iniciar` e `PATCH /viagens/{id}/concluir`:

```json
{"odometroSaida": 60}
```

```json
{"odometroChegada": 75}
```

Campos ou datas ISO com fuso horário inválidos retornam 400. Viagem, veículo ou motorista ativo inexistente retorna 404. Conflito de alocação, manutenção no período ou transição inválida retorna 409. Odômetro inferior ao atual do veículo retorna 422 (`RN-03`).

## Ocorrências (HU-01)

| Método e caminho | Resultado |
|---|---|
| GET /viagens/{id}/ocorrencias | 200 e lista das ocorrências ativas da viagem, ordenadas da mais recente para a mais antiga (`criadoEm` desc). |
| POST /viagens/{id}/ocorrencias | 201 e ocorrência registrada para a viagem. Exige que a viagem esteja `EM_ANDAMENTO`. |

Corpo para POST (Content-Type: application/json):

```json
{
  "tipo": "Pneu",
  "descricao": "Pneu furado no km 42"
}
```

ID de viagem inválido, `tipo` vazio/acima de 60 caracteres ou `descricao` vazia retornam 400. Viagem inexistente ou inativa retorna 404. Viagem que não esteja `EM_ANDAMENTO` retorna 409.

## Histórico de viagens

O histórico registra os eventos associados a uma viagem em ordem cronológica, incluindo criação, início, ocorrências, paradas, retomadas, conclusão e cancelamento.

| Método e caminho | Resultado |
|---|---|
| GET /viagens/{id}/historico | 200 e lista dos eventos ativos do histórico da viagem, ordenados por `criadoEm` crescente. |
| POST /viagens/{id}/eventos | 201 e evento manual (`PARADA_REGISTRADA` ou `VIAGEM_RETOMADA`) registrado para a viagem em `EM_ANDAMENTO`. |

Corpo para POST (Content-Type: application/json) — `local` (até 200 caracteres) e `observacao` (até 500 caracteres) são opcionais:

```json
{
  "evento": "PARADA_REGISTRADA",
  "local": "Posto na estrada",
  "observacao": "Parada para descanso"
}
```

```json
{
  "evento": "VIAGEM_RETOMADA",
  "local": "Posto na estrada"
}
```

ID de viagem inválido, `evento` fora dos valores permitidos ou `local`/`observacao` inválidos retornam 400. Viagem inexistente ou inativa retorna 404. Viagem que não esteja `EM_ANDAMENTO`, parada duplicada ou retomada sem parada anterior retornam 409.
