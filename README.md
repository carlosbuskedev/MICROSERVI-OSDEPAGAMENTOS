# Fluxo de Pagamento (Node + Microsserviços)

Projeto de microsserviços em Node.js para processamento assíncrono de transações de pagamento com comunicação via REST e AMQP.

## Visão Geral

O repositório é dividido em dois serviços independentes:

- `payment-service`: expõe a API REST para criação de transações, grava a transação no Postgres e publica eventos no RabbitMQ.
- `notification-service`: consome eventos do RabbitMQ, registra a notificação e persiste o histórico no Postgres.

### Fluxo Assíncrono

1. O cliente envia a solicitação de transação para o `payment-service` via REST.
2. O `payment-service` salva a transação com status `PENDING`.
3. O `payment-service` publica o evento `register` na fila RabbitMQ.
4. O `notification-service` consome o evento e registra a notificação de recebimento.
5. Depois de um atraso configurável, o `payment-service` altera a transação para `SUCCESS`.
6. O `payment-service` publica o evento `confirmation` na fila RabbitMQ.
7. O `notification-service` consome o evento e registra a notificação de confirmação.

## Arquitetura

```text
Cliente
  -> payment-service (REST)
  -> Postgres (payment_transactions)
  -> RabbitMQ (exchange payments.events)
  -> notification-service (consumer AMQP)
  -> Postgres (mails)
```

## Pré-requisitos

- Node.js 20+
- Docker + Docker Compose
- Windows: use PowerShell

## Infraestrutura

O arquivo [docker-compose.yml](docker-compose.yml) sobe:

- Postgres na porta 5433 por padrão
- RabbitMQ na porta 5672 por padrão
- RabbitMQ Management UI na porta 15672 por padrão

## Variáveis de Ambiente

### Infraestrutura

Arquivo: [infra.env.example](infra.env.example)

- `POSTGRES_USER`: usuário do banco
- `POSTGRES_PASSWORD`: senha do banco
- `POSTGRES_DB`: nome do banco
- `POSTGRES_PORT`: porta exposta localmente
- `RABBITMQ_DEFAULT_USER`: usuário do RabbitMQ
- `RABBITMQ_DEFAULT_PASS`: senha do RabbitMQ
- `RABBITMQ_PORT`: porta AMQP exposta localmente
- `RABBITMQ_MANAGEMENT_PORT`: porta da interface web do RabbitMQ

### payment-service

Arquivo: [payment-service/.env.example](payment-service/.env.example)

- `PORT`: porta HTTP do serviço
- `DATABASE_HOST`: host do Postgres
- `DATABASE_PORT`: porta do Postgres
- `DATABASE_USER`: usuário do banco
- `DATABASE_PASSWORD`: senha do banco
- `DATABASE_NAME`: nome do banco
- `RABBITMQ_URL`: URL de conexão com RabbitMQ
- `AMQP_EXCHANGE`: exchange usada pelos eventos
- `AMQP_QUEUE_NOTIFICATIONS`: fila consumida pelo serviço de notificação
- `CONFIRM_DELAY_MS`: atraso antes de confirmar a transação
- `DEFAULT_CURRENCY`: moeda padrão da transação

### notification-service

Arquivo: [notification-service/.env.example](notification-service/.env.example)

- `PORT`: porta HTTP do serviço
- `DATABASE_HOST`: host do Postgres
- `DATABASE_PORT`: porta do Postgres
- `DATABASE_USER`: usuário do banco
- `DATABASE_PASSWORD`: senha do banco
- `DATABASE_NAME`: nome do banco
- `MAIL_DOMAIN`: domínio usado para compor o destino da notificação
- `RABBITMQ_URL`: URL de conexão com RabbitMQ
- `AMQP_EXCHANGE`: exchange usada pelos eventos
- `AMQP_QUEUE_NOTIFICATIONS`: fila consumida pelo serviço de notificação

## Como Rodar

### 1) Subir a infraestrutura

Na raiz do projeto:

- Crie o arquivo `infra.env` (copie do exemplo) e suba os containers (comandos abaixo).

```powershell
Copy-Item .\infra.env.example .\infra.env
docker compose --env-file infra.env up -d
```

RabbitMQ Management UI:

- URL: http://localhost:15672
- Login/senha: definidos em `infra.env` (`RABBITMQ_DEFAULT_USER` / `RABBITMQ_DEFAULT_PASS`)

Postgres:

- Host: localhost
- Porta: 5433 (ou `POSTGRES_PORT` do `infra.env`)
- Database: payments
- Usuário/senha: `app` / `app` (ou do `infra.env`)

### 2) Rodar o payment-service

```powershell
cd .\payment-service
Copy-Item .\.env.example .\.env -ErrorAction SilentlyContinue
npm install
npm run dev
```

Serviço disponível em http://localhost:3001.

### 3) Rodar o notification-service

```powershell
cd .\notification-service
Copy-Item .\.env.example .\.env -ErrorAction SilentlyContinue
npm install
npm run dev
```

Serviço disponível em http://localhost:3002.

## Como Testar

### Criar uma transação

```powershell
Invoke-RestMethod -Method Post `
  -Uri "http://localhost:3001/transactions" `
  -ContentType "application/json" `
  -Body (@{ userId = "u1"; amount = 129.90 } | ConvertTo-Json)
```

Resposta esperada:

- `status: PENDING`
- `userId`, `amount`, `currency` e `createdAt`

### Verificar o fluxo assíncrono

Ao disparar a transação, o fluxo deve seguir esta ordem:

- gravação da transação como `PENDING`
- publicação do evento `register`
- consumo do evento pelo `notification-service`
- atualização da transação para `SUCCESS`
- publicação do evento `confirmation`
- novo consumo pelo `notification-service`

### Verificar os logs do notification-service

No console do `notification-service`, devem aparecer 2 linhas de mensagens semelhantes a:

- `event=register ...`
- `event=confirmation ...`

### Verificar a persistência das notificações

```powershell
Invoke-RestMethod "http://localhost:3002/mails?idUser=u1"
```

O retorno deve trazer 2 registros para a mesma transação:

- `orderConfirmation`
- `paymentConfirmation`

## Banco de Dados

- `payment_transactions`: transações do pagamento com evolução de status de `PENDING` para `SUCCESS`
- `mails`: notificações persistidas pelo serviço de notificação
