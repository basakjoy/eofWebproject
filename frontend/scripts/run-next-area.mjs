import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const nextCli = require.resolve('next/dist/bin/next');
const [command, area] = process.argv.slice(2);
const areas = {
  admin: { port: 3001, distDir: '.next-admin' },
  'super-admin': { port: 3002, distDir: '.next-super-admin' },
};

if (!['dev', 'build', 'start'].includes(command) || !areas[area]) {
  console.error('Usage: run-next-area.mjs <dev|build|start> <admin|super-admin>');
  process.exit(1);
}

const areaConfig = areas[area];
const args = [nextCli, command];
if (command !== 'build') args.push('--port', String(areaConfig.port));

const nextProcess = spawn(process.execPath, args, {
  env: { ...process.env, NEXT_DIST_DIR: areaConfig.distDir },
  stdio: 'inherit',
});

nextProcess.on('error', (error) => {
  console.error(`Failed to start Next.js for ${area}:`, error);
  process.exitCode = 1;
});

nextProcess.on('exit', (code) => {
  process.exitCode = code ?? 1;
});
