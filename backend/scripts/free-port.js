import { execSync } from 'child_process';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, '../.env');

dotenv.config({ path: envPath });
dotenv.config();

const port = Number(process.env.PORT || 3100);

function getPidsForPort(targetPort) {
  if (process.platform === 'win32') {
    const output = execSync(`netstat -ano | findstr :${targetPort}`, { encoding: 'utf8' });

    return output
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .filter((line) => line.includes('LISTENING'))
      .map((line) => line.split(/\s+/).pop())
      .filter(Boolean);
  }

  const output = execSync(`lsof -ti tcp:${targetPort}`, { encoding: 'utf8' });

  return output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function stopPid(pid) {
  if (process.platform === 'win32') {
    execSync(`taskkill /PID ${pid} /F`, { stdio: 'ignore' });
    return;
  }

  execSync(`kill -9 ${pid}`, { stdio: 'ignore' });
}

try {
  const pids = [...new Set(getPidsForPort(port))];

  if (!pids.length) {
    process.exit(0);
  }

  pids.forEach((pid) => stopPid(pid));
  console.log(`Released port ${port} from PID: ${pids.join(', ')}`);
} catch (error) {
  process.exit(0);
}
