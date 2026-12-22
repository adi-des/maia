// Starts the built app the way the live site runs it, with test settings.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import net from 'node:net';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const isolate = fileURLToPath(new URL('./isolate.cjs', import.meta.url));

// Fixed to this machine on purpose. The app always uses a database called
// "maia", so the tests must never be pointed at the real one.
export const MONGO_URL = 'mongodb://127.0.0.1:27018/';
export const OPENAI_KEY = 'test-key-not-real';
export const GMAIL_USER = 'maia-test@example.com';

async function freePort() {
  const server = net.createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  server.close();
  await once(server, 'close');
  return port;
}

export async function startApp({ openai, gmail, mongoUrl = MONGO_URL } = {}) {
  if (!existsSync(join(root, '.next', 'BUILD_ID'))) {
    throw new Error('There is no build to test. Run "npm run build" first.');
  }

  const port = await freePort();
  const child = spawn(
    process.execPath,
    ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', String(port)],
    {
      cwd: root,
      stdio: ['ignore', 'pipe', 'pipe'],
      // Only what's listed here, so nothing comes in from the developer's shell.
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        NODE_ENV: 'production',
        NEXT_TELEMETRY_DISABLED: '1',
        NODE_OPTIONS: `--require ${JSON.stringify(isolate)}`,
        NODE_EXTRA_CA_CERTS: gmail?.certFile ?? '',
        FAKE_SMTP_PORT: String(gmail?.port ?? 1),
        OPENAI_API_KEY: OPENAI_KEY,
        OPENAI_BASE_URL: openai?.url ?? 'http://127.0.0.1:1/v1',
        MONGODB_URI: mongoUrl,
        GMAIL_USER,
        GMAIL_PASS: 'not-a-real-password',
        RENDER: '',
      },
    },
  );
  let output = '';
  child.stdout.on('data', (chunk) => (output += chunk));
  child.stderr.on('data', (chunk) => (output += chunk));
  const stopIfTestsCrash = () => child.kill();
  process.once('exit', stopIfTestsCrash);

  const hasExited = () => child.exitCode !== null || child.signalCode !== null;
  const app = {
    url: `http://127.0.0.1:${port}`,
    async stop() {
      process.off('exit', stopIfTestsCrash);
      if (hasExited()) return;
      child.kill();
      await once(child, 'exit');
    },
  };

  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline && !hasExited()) {
    const response = await fetch(`${app.url}/about`).catch(() => null);
    if (response?.ok) return app;
    await sleep(100);
  }
  await app.stop();
  throw new Error(`The app didn't start:\n${output}`);
}
