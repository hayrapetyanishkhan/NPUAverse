import { readFile, appendFile } from 'node:fs/promises'
import { parseEnv } from 'node:util'
import { generateVAPIDKeys } from 'web-push'

const envFile = new URL('../../.env', import.meta.url)
const current = parseEnv(await readFile(envFile, 'utf8'))
if (current.VAPID_PUBLIC_KEY || current.VAPID_PRIVATE_KEY) {
  if (!current.VAPID_PUBLIC_KEY || !current.VAPID_PRIVATE_KEY) {
    throw new Error('The existing VAPID key pair is incomplete.')
  }
  console.log('Existing browser push keys were kept.')
} else {
  const { publicKey, privateKey } = generateVAPIDKeys()
  const subject = current.VAPID_SUBJECT ? '' : '\nVAPID_SUBJECT=mailto:info@polytechnic.am'
  await appendFile(
    envFile,
    `\n# Browser push\nVAPID_PUBLIC_KEY=${publicKey}\nVAPID_PRIVATE_KEY=${privateKey}${subject}\n`,
  )
  console.log('Browser push keys saved in .env.')
}
