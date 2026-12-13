const fs = require('node:fs');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const root = path.resolve(__dirname, '../..');
const children = new Set();
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) child.kill('SIGTERM');
}
function launch(binary, args, cwd, extraEnv = {}) {
  const child = spawn(binary, args, {
    cwd, stdio: 'inherit', env: { ...process.env, NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1', ...extraEnv },
  });
  children.add(child);
  child.on('error', error => { console.error(error.message); stop(1); });
  child.on('exit', () => { children.delete(child); stop(1); });
}
process.on('SIGTERM', () => stop(0));
process.on('SIGINT', () => stop(0));

async function main() {
  execFileSync(process.execPath, ['scripts/local-mysql.cjs', 'start'], { cwd: root, stdio: 'inherit' });
  const bundled = path.join(root, '.local/caddy');
  launch(fs.existsSync(bundled) ? bundled : 'caddy', ['run', '--config', 'deploy/local/Caddyfile'], root);
  const ca = path.join(root, '.local/caddy-data/pki/authorities/local/root.crt');
  for (let i = 0; !stopping && !fs.existsSync(ca) && i < 150; i++) await delay(200);
  if (stopping) return;
  if (!fs.existsSync(ca)) throw new Error('Caddy did not initialize the local HTTPS certificate.');
  launch(process.execPath, ['scripts/with-env.cjs', 'dist/main.js'], path.join(root, 'backend'));
  for (const [app, port] of [['frontend', '4002'], ['admin', '4001']]) {
    launch(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', port],
      path.join(root, app), { NODE_EXTRA_CA_CERTS: ca });
  }
}
main().catch(error => { console.error(error.message); stop(1); });
