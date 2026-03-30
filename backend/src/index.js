import cors from 'cors';
import express from 'express';
import { env, hasRequiredEnv } from './config/env.js';
import chatRouter from './routes/chat.js';

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    model: env.minimaxModel,
    baseURL: env.minimaxBaseUrl,
    hasApiKey: hasRequiredEnv()
  });
});

app.use('/api', chatRouter);

app.use((err, _req, res, _next) => {
  res.status(500).json({ error: err.message || 'Internal server error' });
});

const server = app.listen(env.port, () => {
  console.log(`Backend listening on http://localhost:${env.port}`);
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${env.port} is already in use. Update backend/.env or stop the existing process.`);
    process.exit(1);
  }

  throw error;
});
