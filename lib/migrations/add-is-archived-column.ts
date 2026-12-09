import { sql } from 'drizzle-orm';
import { db } from '../db';

async function main() {
  console.log('Adding is_archived column to events table...');

  // Add is_archived column to events table
  await db.execute(sql`
    ALTER TABLE events 
    ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT FALSE;
  `);

  console.log('Migration completed successfully');
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
