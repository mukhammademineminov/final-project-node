import mongoose from 'mongoose';
import { config } from './index';

export { mongoose };

export async function connectMongo(): Promise<void> {
  await mongoose.connect(config.mongoUri);
}
