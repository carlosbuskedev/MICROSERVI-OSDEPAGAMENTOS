import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type MailType = 'orderConfirmation' | 'paymentConfirmation';

@Entity({ name: 'mails' })
export class Mail {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 128 })
  idUser!: string;

  @Column({ type: 'varchar', length: 254 })
  mailDestination!: string;

  @Column({ type: 'text' })
  mailContent!: string;

  @Column({ type: 'varchar', length: 32 })
  mailType!: MailType;

  @Column({ type: 'varchar', length: 128, nullable: true })
  transactionId!: string | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  eventId!: string | null;

  @CreateDateColumn()
  createdAt!: Date;
}

