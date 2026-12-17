import { Sequelize } from 'sequelize';
import { config } from './index';

export const sequelize = new Sequelize(config.postgres.url, {
  dialect: 'postgres',
  logging: false,
  ...(config.postgres.ssl
    ? { dialectOptions: { ssl: { require: true } } }
    : {}),
});

export async function connectPostgres(): Promise<void> {
  await sequelize.authenticate();
}
