import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendEnvPath = path.resolve(__dirname, '../../.env');

dotenv.config({ path: backendEnvPath });
dotenv.config();

export const env = {
  port: Number(process.env.PORT || 3100),
  minimaxApiKey: process.env.MINIMAX_API_KEY || '',
  minimaxBaseUrl: process.env.MINIMAX_BASE_URL || 'https://api.minimaxi.com/v1',
  minimaxModel: process.env.MINIMAX_MODEL || 'MiniMax-M2.7'
};

export function hasRequiredEnv() {
  return Boolean(env.minimaxApiKey);
}
