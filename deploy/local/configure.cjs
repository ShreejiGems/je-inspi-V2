const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const root = path.resolve(__dirname, '../..');

function configure(app, file, settings) {
  const target = path.join(root, app, file);
  const sample = fs.readFileSync(path.join(root, app, '.env.example'), 'utf8');
  const lines = sample.trimEnd().split('\n').filter(line => {
    const key = line.split('=')[0];
    return !Object.hasOwn(settings, key);
  });
  for (const [key, value] of Object.entries(settings)) lines.push(key + '=' + value);
  try {
    fs.writeFileSync(target, lines.join('\n') + '\n', { flag: 'wx', mode: 0o600 });
    console.log('Created', app + '/' + file);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    console.log('Using existing', app + '/' + file);
  }
}

configure('backend', '.env', {
  HOST: '127.0.0.1', ENV: 'PRODUCTION', NODE_ENV: 'production',
  JWT_SECRET: randomBytes(48).toString('hex'),
  BASE_URL: 'https://shop.localhost:8443',
  PASSWORD_RESET_URL: 'https://shop.localhost:8443/reset-password',
  CORS_ORIGINS: 'https://shop.localhost:8443,https://admin.localhost:8443',
  TRUST_PROXY_LOOPBACK: 'true',
  LOCAL_MEDIA_ORIGIN: 'https://localhost:8444',
});
for (const app of ['frontend', 'admin']) {
  configure(app, '.env.local', { NEXT_API_ENDPOINT: 'http://127.0.0.1:1631', MEDIA_HOST: 'localhost' });
}
