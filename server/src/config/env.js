import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function parseIntOrDefault(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

export function getEnv() {
  const splitA = parseIntOrDefault(process.env.FALLBACK_SPLIT_A, 50);
  const splitB = parseIntOrDefault(process.env.FALLBACK_SPLIT_B, 50);

  return {
    nodeEnv: process.env.NODE_ENV || 'development',
    port: parseIntOrDefault(process.env.PORT, 5000),
    clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    supabaseUrl: process.env.SUPABASE_URL || '',
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    flagsmithServerKey: process.env.FLAGSMITH_SERVER_KEY || '',
    flagsmithApiUrl: process.env.FLAGSMITH_API_URL || 'https://edge.api.flagsmith.com/api/v1/',
    flagsmithTimeoutMs: parseIntOrDefault(process.env.FLAGSMITH_TIMEOUT_MS, 2000),
    defaultExperimentKey: process.env.DEFAULT_EXPERIMENT_KEY || 'checkout_experience',
    fallbackSplitA: splitA + splitB === 100 ? splitA : 50,
    fallbackSplitB: splitA + splitB === 100 ? splitB : 50,
    get hasSupabase() {
      return Boolean(
        this.supabaseUrl &&
        this.supabaseServiceRoleKey &&
        !this.supabaseUrl.includes('your-project-ref') &&
        !this.supabaseServiceRoleKey.includes('your-supabase')
      );
    },
    get hasFlagsmith() {
      return Boolean(
        this.flagsmithServerKey &&
        !this.flagsmithServerKey.includes('your-flagsmith')
      );
    }
  };
}

export const env = getEnv();
