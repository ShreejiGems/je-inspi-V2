const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const file = path.resolve(__dirname, '../../.local/admin-login.json');

async function main() {
  const credentials = { email: 'admin@je-inspi.local', password: randomBytes(24).toString('base64url') };
  // Save first so a lost HTTP response never loses the generated password.
  fs.writeFileSync(file, JSON.stringify(credentials, null, 2), { flag: 'wx', mode: 0o600 });
  const response = await fetch('http://127.0.0.1:1631/auth/admin-signup', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(credentials),
  });
  if (!response.ok) throw new Error('Admin signup returned HTTP ' + response.status + '. Check the API and existing admin before retrying.');
  console.log('Admin created. Login details are in .local/admin-login.json');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
