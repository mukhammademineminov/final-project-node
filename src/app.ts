import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './config';
import healthRouter from './routes/health';

const app = express();

app.use(helmet());
app.use(cors({ origin: config.corsOrigin }));
app.use(express.json());
app.use('/health', healthRouter);

export default app;
