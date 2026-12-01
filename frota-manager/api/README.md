# API de veículos do FrotaManager

Implementa o schema PostgreSQL do domínio da frota e as APIs de veículos, motoristas e manutenções. O serviço escuta em 127.0.0.1 para desenvolvimento local. A autenticação dos perfis de gestor e motorista está pendente.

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

## Histórico de viagens

O histórico registra os eventos associados a uma viagem, em ordem cronológica.

### Consultar histórico

`GET /viagens/:id/historico`

Exemplo: `GET /viagens/ID_DA_VIAGEM/historico`

### Registrar parada ou retomada

`POST /viagens/:id/eventos`

A viagem precisa estar em andamento. O campo `evento` aceita `PARADA_REGISTRADA` ou `VIAGEM_RETOMADA`. Os campos `local` e `observacao` são opcionais.

Exemplo de parada:

```json
{
  "evento": "PARADA_REGISTRADA",
  "local": "Posto na estrada",
  "observacao": "Parada para descanso"
}
```

Exemplo de retomada:

```json
{
  "evento": "VIAGEM_RETOMADA",
  "local": "Posto na estrada"
}
```

O histórico também registra automaticamente a criação, o início, as ocorrências, a conclusão e o cancelamento da viagem.