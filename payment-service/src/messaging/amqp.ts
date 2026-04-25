import { Channel, ChannelModel, Options, connect } from 'amqplib';
import { loadEnv } from '../env';

export type PaymentEventName = 'register' | 'confirmation';

export type PaymentEvent<T extends object> = {
  id: string;
  name: PaymentEventName;
  occurredAt: string;
  data: T;
};

export class AmqpBus {
  private conn?: ChannelModel;
  private channel?: Channel;

  constructor(private readonly url: string) {}

  async connect() {
    if (this.conn && this.channel) return;

    this.conn = await connect(this.url);
    this.channel = await this.conn.createChannel();

    this.channel.on('error', () => {
      this.channel = undefined;
    });

    this.conn.on('close', () => {
      this.conn = undefined;
      this.channel = undefined;
    });
  }

  async setupTopology() {
    const env = loadEnv();
    await this.connect();
    if (!this.channel) throw new Error('AMQP channel not available');

    await this.channel.assertExchange(env.AMQP_EXCHANGE, 'topic', { durable: true });
    await this.channel.assertQueue(env.AMQP_QUEUE_NOTIFICATIONS, { durable: true });

    await this.channel.bindQueue(env.AMQP_QUEUE_NOTIFICATIONS, env.AMQP_EXCHANGE, 'register');
    await this.channel.bindQueue(env.AMQP_QUEUE_NOTIFICATIONS, env.AMQP_EXCHANGE, 'confirmation');
  }

  async publish(routingKey: PaymentEventName, message: unknown, options?: Options.Publish) {
    const env = loadEnv();
    await this.connect();
    if (!this.channel) throw new Error('AMQP channel not available');

    await this.channel.assertExchange(env.AMQP_EXCHANGE, 'topic', { durable: true });

    const payload = Buffer.from(JSON.stringify(message));
    const ok = this.channel.publish(env.AMQP_EXCHANGE, routingKey, payload, {
      contentType: 'application/json',
      persistent: true,
      ...options,
    });
    return ok;
  }

  async close() {
    await this.channel?.close().catch(() => undefined);
    await this.conn?.close().catch(() => undefined);
    this.channel = undefined;
    this.conn = undefined;
  }
}

