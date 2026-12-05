import fs from 'node:fs';
import bcrypt from 'bcryptjs';

const env = fs.readFileSync('.env', 'utf8');
const line = env.split(/\r?\n/).find((value) => value.startsWith('ADMIN_PASSWORD_HASH='));
const hash = line?.slice('ADMIN_PASSWORD_HASH='.length).replace(/^"|"$/g, '') ?? '';
console.log({ hashLength: hash.length, matches: bcrypt.compareSync('Sambat-b6bee658f1e96dbe!', hash) });

const asyncMatches = await bcrypt.compare('Sambat-b6bee658f1e96dbe!', hash);
console.log({ asyncMatches });
