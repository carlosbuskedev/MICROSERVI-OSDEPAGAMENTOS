export type Notification = {
  userId?: string;
  message: string;
  transactionId?: string;
  eventName: string;
  occurredAt?: string;
};

export class Notifier {
  async notify(n: Notification) {
    console.log(
      `[notification-service] event=${n.eventName} user=${n.userId ?? '-'} tx=${n.transactionId ?? '-'} message="${n.message}"`,
    );
  }
}

