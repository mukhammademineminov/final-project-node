import { connectMongo, mongoose } from './mongoose';
import { config } from './index';
import { connectPostgres, sequelize } from './sequelize';
import { initializeAssociations } from '../models/associations';

export async function connectDatabases(): Promise<void> {
  initializeAssociations();
  await Promise.all([connectPostgres(), connectMongo()]);
  if (config.dbSync) {
    await sequelize.sync();
  }
}

export async function closeDatabases(): Promise<void> {
  await Promise.all([sequelize.close(), mongoose.disconnect()]);
}
