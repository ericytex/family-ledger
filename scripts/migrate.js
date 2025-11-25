import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { getSQL } from '../src/lib/db.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

async function runMigrations() {
  console.log('🚀 Starting database migrations...\n')

  try {
    // Get SQL connection (with IPv4 resolution)
    const sql = await getSQL()
    
    // Read and execute the combined migration file
    const migrationPath = join(__dirname, '../supabase/migrations/APPLY_ALL_MIGRATIONS.sql')
    const migrationSQL = readFileSync(migrationPath, 'utf-8')

    console.log('📄 Reading migration file...')
    console.log('⚙️  Executing migrations...\n')

    // Execute the migration
    await sql.unsafe(migrationSQL)

    console.log('✅ All migrations completed successfully!\n')
    console.log('📊 Database is now ready with:')
    console.log('   - Budgets table')
    console.log('   - User profiles and sharing')
    console.log('   - Shared transactions support')
    console.log('   - All RLS policies configured\n')

  } catch (error) {
    console.error('❌ Migration failed:', error.message)
    if (error.detail) {
      console.error('   Details:', error.detail)
    }
    if (error.hint) {
      console.error('   Hint:', error.hint)
    }
    process.exit(1)
  } finally {
    await sql.end()
  }
}

runMigrations()

