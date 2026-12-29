import { proveGeneration } from './lib/prove-generation.js'

// Spends credit: about three requests to the provider named in .env.local.
const { code, lines } = await proveGeneration({ folder: `.data/ai-proof-${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}`, onStatus: status => console.log(status) })
console.log(`\n${lines.join('\n')}`)
process.exitCode = code
