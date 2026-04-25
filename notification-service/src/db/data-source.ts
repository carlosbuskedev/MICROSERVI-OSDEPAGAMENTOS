import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { loadEnv } from '../env';
import { Mail } from './entities/Mail';

const env = loadEnv();

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: env.DATABASE_HOST,
  port: env.DATABASE_PORT,
  username: env.DATABASE_USER,
  password: env.DATABASE_PASSWORD,
  database: env.DATABASE_NAME,
  entities: [Mail],
  synchronize: true,
  logging: false,
});

