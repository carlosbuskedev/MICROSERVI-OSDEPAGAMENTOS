# Fluxo de Pagamento (Node + Microsserviços)

Este projeto implementa **2 microsserviços independentes**:

- **`payment-service`**: recebe a transação via **REST**, salva no **Postgres** e publica eventos via **RabbitMQ (AMQP)**.
- **`notification-service`**: consome os eventos do RabbitMQ, “notifica” (log) e **persiste as notificações** no Postgres (tabela `mails`).

## Pré-requisitos

- **Node.js 20+**
- **Docker + Docker Compose**
- Windows: use **PowerShell**

## Como rodar o projeto

### 1) Subir a infraestrutura (Postgres + RabbitMQ)

Na raiz do projeto:

1. Crie o arquivo `infra.env` (copie do exemplo):

```powershell
Copy-Item .\infra.env.example .\infra.env
```

2. Suba os containers:

```powershell
docker compose --env-file infra.env up -d
```
RabbitMQ Management UI:
- URL: `http://localhost:15672`
- Login/senha: definidos no `infra.env` (`RABBITMQ_DEFAULT_USER` / `RABBITMQ_DEFAULT_PASS`)

Postgres (para clientes como DBeaver/pgAdmin):
- Host: `localhost`
- Porta: `5433` (ou `POSTGRES_PORT` do `infra.env`)
- DB: `payments`
- User/Pass: `app` / `app` (ou do `infra.env`)

### 2) Rodar o `payment-service`

Em um terminal:

```powershell
cd .\payment-service
Copy-Item .\.env.example .\.env -ErrorAction SilentlyContinue
npm install
npm run dev
```

Ele sobe em `http://localhost:3001`.

### 3) Rodar o `notification-service`

Em outro terminal:

```powershell
cd .\notification-service
Copy-Item .\.env.example .\.env -ErrorAction SilentlyContinue
npm install
npm run dev
```

Ele sobe em `http://localhost:3002`.

## Como testar

 Disparar uma transação (gera mensagens na fila)

```powershell
Invoke-RestMethod -Method Post `
  -Uri "http://localhost:3001/transactions" `
  -ContentType "application/json" `
  -Body (@{ userId = "u1"; amount = 129.90 } | ConvertTo-Json)
```

O fluxo é assíncrono:
- cria transação **PENDING**
- publica evento `register`
- confirma transação (**SUCCESS**) após `CONFIRM_DELAY_MS`
- publica evento `confirmation`

### Verificar consumo/“notificação” (logs do notification-service)

No console do `notification-service`, devem aparecer 2 linhas:
- `event=register ...`
- `event=confirmation ...`

### Verificar persistência no banco (notificações)

O `notification-service` expõe um endpoint para consulta:

```powershell
Invoke-RestMethod "http://localhost:3002/mails?idUser=u1"
```

Deve retornar **2 registros** (um `orderConfirmation` e um `paymentConfirmation`) para a mesma transação.

## O que existe no banco

- `payment_transactions`: transações do pagamento (`PENDING` → `SUCCESS`)
- `mails`: notificações persistidas pelo serviço de notificação
