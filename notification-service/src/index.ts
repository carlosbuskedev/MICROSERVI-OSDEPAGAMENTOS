import 'dotenv/config';
import express from 'express';
import { loadEnv } from './env';
import { NotificationConsumer } from './messaging/consumer';
import { Notifier } from './notifier';
import { AppDataSource } from './db/data-source';
import { Mail, MailType } from './db/entities/Mail';

async function main() {
  const env = loadEnv();
  const app = express();

  app.get('/health', (_req, res) => res.json({ ok: true, service: 'notification' }));

  await AppDataSource.initialize();

  app.get('/mails', async (req, res) => {
    const idUser = typeof req.query.idUser === 'string' ? req.query.idUser : undefined;
    const repo = AppDataSource.getRepository(Mail);
    const rows = idUser
      ? await repo.find({ where: { idUser }, order: { createdAt: 'DESC' } })
      : await repo.find({ order: { createdAt: 'DESC' } });
    return res.json(rows);
  });

  const server = app.listen(env.PORT, () => {
    console.log(`notification-service listening on :${env.PORT}`);
  });

  const notifier = new Notifier();
  const consumer = new NotificationConsumer(env.RABBITMQ_URL);

  await consumer.connectAndConsume(async (event) => {
    const message = event?.data?.notification ?? JSON.stringify(event?.data ?? {});

    const mailType: MailType =
      event?.name === 'confirmation' ? 'paymentConfirmation' : 'orderConfirmation';

    await notifier.notify({
      eventName: event?.name ?? 'unknown',
      userId: event?.data?.userId,
      transactionId: event?.data?.transactionId,
      message,
      occurredAt: event?.occurredAt,
    });

    try {
      const repo = AppDataSource.getRepository(Mail);
      const idUser = String(event?.data?.userId ?? '');
      const mail = repo.create({
        idUser,
        mailDestination: `${idUser || 'user'}@${env.MAIL_DOMAIN}`,
        mailContent: message,
        mailType,
        transactionId: event?.data?.transactionId ?? null,
        eventId: event?.id ?? null,
      });
      await repo.save(mail);
    } catch (err) {
      console.error('Failed to persist mail', err);
    }
  });

  const shutdown = async () => {
    server.close(() => undefined);
    await consumer.close();
    await AppDataSource.destroy().catch(() => undefined);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

