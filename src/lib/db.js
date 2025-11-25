import postgres from 'postgres'
import { config } from 'dotenv'
import dns from 'dns'
import { promisify } from 'util'

// Load environment variables
config()

const resolve4 = promisify(dns.resolve4)

let connectionString = process.env.DATABASE_URL

if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is required. Make sure you have a .env file with DATABASE_URL set.')
}

// Try to resolve hostname to IPv4 and use IP directly
async function getConnectionConfig() {
  try {
    const url = new URL(connectionString.replace('postgresql://', 'http://'))
    const hostname = url.hostname
    
    // Try to resolve to IPv4
    try {
      const addresses = await resolve4(hostname)
      if (addresses && addresses.length > 0) {
        // Use IPv4 address directly
        connectionString = connectionString.replace(hostname, addresses[0])
        console.log(`📡 Using IPv4 address: ${addresses[0]}`)
      }
    } catch (resolveError) {
      console.log(`⚠️  Could not resolve IPv4, using hostname: ${hostname}`)
    }
  } catch (error) {
    // If URL parsing fails, use connection string as-is
    console.log('⚠️  Using connection string as provided')
  }

  return {
    connectionString,
    options: {
      max: 1,
      idle_timeout: 20,
      connect_timeout: 30,
      ssl: { rejectUnauthorized: false },
      transform: {
        undefined: null
      }
    }
  }
}

// Create connection with resolved config
let sql = null
let connectionConfig = null

export default async function getSQL() {
  if (!connectionConfig) {
    connectionConfig = await getConnectionConfig()
    sql = postgres(connectionConfig.connectionString, connectionConfig.options)
  }
  return sql
}

// For backward compatibility, also export a default
// But this will need to be awaited
export { getSQL }

