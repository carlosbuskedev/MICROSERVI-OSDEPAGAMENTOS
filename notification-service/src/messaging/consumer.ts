import { Channel, ChannelModel, ConsumeMessage, connect } from 'amqplib';
import { loadEnv } from '../env';

type PaymentEventName = 'register' | 'confirmation';

type PaymentEvent<T extends object> = {
  id: string;
  name: PaymentEventName;
  occurredAt: string;
  data: T;
};

export class NotificationConsumer {
  private conn?: ChannelModel;
  private channel?: Channel;

  constructor(private readonly url: string) {}

  async connectAndConsume(onEvent: (event: PaymentEvent<any>, raw: ConsumeMessage) => Promise<void>) {
    const env = loadEnv();
    this.conn = await connect(this.url);
    this.channel = await this.conn.createChannel();

    await this.channel.assertExchange(env.AMQP_EXCHANGE, 'topic', { durable: true });
    await this.channel.assertQueue(env.AMQP_QUEUE_NOTIFICATIONS, { durable: true });

    await this.channel.bindQueue(env.AMQP_QUEUE_NOTIFICATIONS, env.AMQP_EXCHANGE, 'register');
    await this.channel.bindQueue(env.AMQP_QUEUE_NOTIFICATIONS, env.AMQP_EXCHANGE, 'confirmation');

    await this.channel.prefetch(10);

    await this.channel.consume(env.AMQP_QUEUE_NOTIFICATIONS, async (msg) => {
      if (!msg) return;

      try {
        const content = msg.content.toString('utf-8');
        const event = JSON.parse(content);
        await onEvent(event, msg);
        this.channel!.ack(msg);
      } catch (err) {
        console.error('Failed to process message', err);
        this.channel!.nack(msg, false, false);
      }
    });
  }

  async close() {
    await this.channel?.close().catch(() => undefined);
    await this.conn?.close().catch(() => undefined);
  }
}

