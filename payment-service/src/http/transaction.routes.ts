import { Router } from 'express';
import { z } from 'zod';
import { AppDataSource } from '../db/data-source';
import { PaymentTransaction } from '../db/entities/PaymentTransaction';
import { randomUUID } from 'crypto';
import { AmqpBus, PaymentEvent } from '../messaging/amqp';
import { loadEnv } from '../env';

const CreateTransactionSchema = z.object({
  userId: z.string().min(1).max(128),
  amount: z.number().positive(),
  currency: z.string().min(3).max(8).optional(),
});

export function transactionRoutes(bus: AmqpBus) {
  const router = Router();

  router.post('/transactions', async (req, res) => {
    const parsed = CreateTransactionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'invalid_payload', details: parsed.error.flatten() });
    }

    const env = loadEnv();
    const repo = AppDataSource.getRepository(PaymentTransaction);

    const created = repo.create({
      userId: parsed.data.userId,
      amount: parsed.data.amount.toFixed(2),
      currency: parsed.data.currency ?? env.DEFAULT_CURRENCY,
      status: 'PENDING',
    });
    await repo.save(created);

    const registerEvent: PaymentEvent<{ notification: string; transactionId: string; userId: string }> = {
      id: randomUUID(),
      name: 'register',
      occurredAt: new Date().toISOString(),
      data: {
        notification: `Recebemos a solicitação de pagamento. Transação ${created.id} está PENDENTE.`,
        transactionId: created.id,
        userId: created.userId,
      },
    };

    await bus.publish('register', registerEvent);

    setTimeout(async () => {
      try {
        const tx = await repo.findOneBy({ id: created.id });
        if (!tx) return;

        tx.status = 'SUCCESS';
        await repo.save(tx);

        const confirmationEvent: PaymentEvent<{ notification: string; transactionId: string; userId: string }> = {
          id: randomUUID(),
          name: 'confirmation',
          occurredAt: new Date().toISOString(),
          data: {
            notification: `Pagamento CONFIRMADO com sucesso. Transação ${tx.id} está SUCESSO.`,
            transactionId: tx.id,
            userId: tx.userId,
          },
        };
        await bus.publish('confirmation', confirmationEvent);
      } catch (err) {
        
        console.error('Failed to confirm payment', err);
      }
    }, env.CONFIRM_DELAY_MS);

    return res.status(201).json({
      id: created.id,
      status: created.status,
      userId: created.userId,
      amount: Number(created.amount),
      currency: created.currency,
      createdAt: created.createdAt,
    });
  });

  router.get('/health', (_req, res) => res.json({ ok: true, service: 'payment' }));

  return router;
}

