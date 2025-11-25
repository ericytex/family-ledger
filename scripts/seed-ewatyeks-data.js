import { getSQL } from '../src/lib/db.js'
import { config } from 'dotenv'

config()

const transactions = [
  { category: 'Tithe & Donations', description: 'Tithe', amount: 860000 },
  { category: 'Family Support', description: 'Jennifer', amount: 400000 },
  { category: 'Education', description: 'School fees', amount: 1150000 },
  { category: 'Family Support', description: 'Kahondo', amount: 1140000 },
  { category: 'Home Improvement', description: 'Mable tile', amount: 1000000 },
  { category: 'Transport', description: 'Fuel', amount: 800000 },
  { category: 'Family Support', description: 'Ndyanabo', amount: 300000 },
  { category: 'Loans', description: 'Office Loan', amount: 300000 },
  { category: 'Household', description: 'Home shopping', amount: 1000000 },
  { category: 'Utilities', description: 'Water', amount: 110000 },
  { category: 'Utilities', description: 'Electricity', amount: 50000 },
  { category: 'Health', description: 'Musawo Reg', amount: 120000 },
  { category: 'Home Services', description: 'Ronald Digging', amount: 35000 },
  { category: 'Family Support', description: 'Fred Rabbit', amount: 45000 },
  { category: 'Home Services', description: 'Nalongo Washing', amount: 120000 },
  { category: 'Family Support', description: 'Tracy', amount: 100000 },
  { category: 'Family Support', description: 'Mum Mbale', amount: 100000 },
  { category: 'Loans', description: 'Dembe Loan', amount: 80000 },
  { category: 'Groceries', description: 'Milk', amount: 200000 },
  { category: 'Utilities', description: 'Water', amount: 110000 },
  { category: 'Groceries', description: 'Tissue', amount: 37000 },
  { category: 'Groceries', description: 'Omo', amount: 37000 },
  { category: 'Cleaning Supplies', description: 'Jik', amount: 10000 },
  { category: 'Cleaning Supplies', description: 'Soap', amount: 52000 },
  { category: 'Food & Drinks', description: 'Buto', amount: 82000 },
  { category: 'Loans', description: 'Phone Loan', amount: 581568 },
  { category: 'Transport', description: 'Car Parking', amount: 10000 },
]

async function seedData() {
  console.log('🌱 Seeding ewatyeks account data...\n')

  try {
    const sql = await getSQL()

    // First, find the user by handle or email
    console.log('🔍 Looking for user account "ewatyeks"...')
    let userResult = await sql`
      SELECT id FROM auth.users 
      WHERE email LIKE '%ewatyeks%' OR email = 'ewatyeks@%'
      LIMIT 1
    `

    // If not found by email, try by handle
    if (!userResult || userResult.length === 0) {
      userResult = await sql`
        SELECT id FROM public.user_profiles 
        WHERE handle = 'ewatyeks' OR handle LIKE '%ewatyeks%' OR display_name LIKE '%ewatyeks%'
        LIMIT 1
      `
      if (userResult && userResult.length > 0) {
        userResult = [{ id: userResult[0].id }]
      }
    }

    if (!userResult || userResult.length === 0) {
      console.error('❌ User account "ewatyeks" not found!')
      console.log('💡 Please make sure:')
      console.log('   1. The user "ewatyeks" has signed up')
      console.log('   2. Or create the account first, then run this script')
      process.exit(1)
    }

    const userId = userResult[0].id
    console.log(`✅ Found user: ${userId}\n`)

    // Use today's date for all transactions
    const today = new Date().toISOString().split('T')[0]

    console.log(`📝 Inserting ${transactions.length} transactions...\n`)

    let inserted = 0
    let skipped = 0

    for (const tx of transactions) {
      try {
        // Check if transaction already exists
        const existing = await sql`
          SELECT id FROM public.transactions
          WHERE user_id = ${userId}
          AND description = ${tx.description}
          AND amount = ${tx.amount}
          AND category = ${tx.category}
          AND date = ${today}
          LIMIT 1
        `

        if (existing && existing.length > 0) {
          console.log(`⏭️  Skipped: ${tx.description} (already exists)`)
          skipped++
          continue
        }

        await sql`
          INSERT INTO public.transactions (user_id, date, description, category, amount, type)
          VALUES (${userId}, ${today}, ${tx.description}, ${tx.category}, ${tx.amount}, 'expense')
        `

        console.log(`✅ Added: ${tx.description} - ${tx.amount.toLocaleString()} UGX`)
        inserted++
      } catch (error) {
        console.error(`❌ Error adding ${tx.description}:`, error.message)
      }
    }

    console.log(`\n📊 Summary:`)
    console.log(`   ✅ Inserted: ${inserted} transactions`)
    console.log(`   ⏭️  Skipped: ${skipped} transactions`)
    console.log(`   📅 Date: ${today}`)
    console.log(`   💰 Total: ${transactions.reduce((sum, tx) => sum + tx.amount, 0).toLocaleString()} UGX\n`)

    console.log('✅ Data seeding completed!\n')

  } catch (error) {
    console.error('❌ Seeding failed:', error.message)
    if (error.detail) {
      console.error('   Details:', error.detail)
    }
    process.exit(1)
  } finally {
    const sql = await getSQL()
    await sql.end()
  }
}

seedData()

