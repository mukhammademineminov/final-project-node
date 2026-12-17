import { connectMongo, mongoose } from './mongoose';
import { connectPostgres, sequelize } from './sequelize';

export async function connectDatabases(): Promise<void> {
  await Promise.all([connectPostgres(), connectMongo()]);
}

export async function closeDatabases(): Promise<void> {
  await Promise.all([sequelize.close(), mongoose.disconnect()]);
}
