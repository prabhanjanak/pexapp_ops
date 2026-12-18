const fs = require('fs');
const path = require('path');
const pgDb = require('../db/postgres');

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('ERROR: process.env.DATABASE_URL is not set.');
    process.exit(1);
  }
  const dbFile = path.join(__dirname, '..', 'sankara-db.json');
  if (!fs.existsSync(dbFile)) {
    console.error('ERROR: sankara-db.json not found at', dbFile);
    process.exit(1);
  }
  console.log('Ensuring PostgreSQL schema op_excellence...');
  await pgDb.ensureSchema();

  const raw = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  const data = raw.data || raw;
  const version = Number(raw.version || 1);
  const updatedAt = raw.updatedAt || new Date().toISOString();

  console.log(`Seeding ${(data.units || []).length} units, ${(data.users || []).length} users, ${Object.keys(data.reports || {}).length} report entries...`);
  await pgDb.saveFullStateToPg(data, version, updatedAt);
  console.log('PostgreSQL op_excellence seed completed successfully (version ' + version + ').');
  process.exit(0);
}

main().catch(err => {
  console.error('Seed failed:', err);
  process.exit(1);
});
