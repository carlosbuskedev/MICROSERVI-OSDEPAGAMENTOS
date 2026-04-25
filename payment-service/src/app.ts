import express from 'express';
import { transactionRoutes } from './http/transaction.routes';
import { AmqpBus } from './messaging/amqp';

export function buildApp(bus: AmqpBus) {
  const app = express();
  app.use(express.json());
  app.use(transactionRoutes(bus));
  return app;
}

