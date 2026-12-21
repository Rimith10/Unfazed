// Run only in an owner's private interactive terminal. No files, URLs or logs.
if (!process.stdout.isTTY) throw Error('Use a private interactive terminal')
const crypto = require('node:crypto')
const code = crypto.randomBytes(24).toString('base64url')
console.log('Give this invitation privately to one tester', code)
console.log(
  'Append only this digest to BETA_INVITE_HASHES',
  crypto.createHash('sha256').update(code).digest('hex'),
)
