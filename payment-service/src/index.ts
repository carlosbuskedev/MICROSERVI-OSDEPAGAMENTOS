import 'dotenv/config';
import { loadEnv } from './env';
import { AppDataSource } from './db/data-source';
import { AmqpBus } from './messaging/amqp';
import { buildApp } from './app';

async function main() {
  const env = loadEnv();

  await AppDataSource.initialize();

  const bus = new AmqpBus(env.RABBITMQ_URL);
  await bus.setupTopology();

  const app = buildApp(bus);
  const server = app.listen(env.PORT, () => {
    
    console.log(`payment-service listening on :${env.PORT}`);
  });

  const shutdown = async () => {
    server.close(() => undefined);
    await bus.close();
    await AppDataSource.destroy().catch(() => undefined);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

main().catch((err) => {
  
  console.error(err);
  process.exit(1);
});

