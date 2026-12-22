import dotenv from 'dotenv';
import { initializeDatabase } from './db.js';
import { initializeOpExcellence } from './opExcellence.js';

dotenv.config();

console.log('====================================================');
console.log('  SANKARA EYE HOSPITAL - POSTGRESQL DB AUTOBUILD    ');
console.log('====================================================');

async function runDbInit() {
  await initializeDatabase();
  await initializeOpExcellence();
}

runDbInit()
  .then(() => {
    console.log('\n[SUCCESS] PostgreSQL schemas (public + op_excellence) verified, migrated & seeded successfully!');
    console.log('All 14 Hospital Units, Unit Personnel & Administrative accounts are ready for production.\n');
    process.exit(0);
  })
  .catch((err) => {
    console.error('\n[FATAL] Database initialization failed:', err);
    process.exit(1);
  });
