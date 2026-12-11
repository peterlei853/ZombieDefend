#!/usr/bin/env node
/**
 * Helper CLI to generate or hash ZombieDefend GitHub Pages invite tokens.
 *
 * Usage:
 *   node tools/make-token.mjs                   # generates a random token + SHA-256 hash
 *   node tools/make-token.mjs my-custom-token   # hashes your custom token
 */
import crypto from 'node:crypto';

const custom = process.argv.slice(2).join(' ').trim();
const token =
  custom ||
  `ZD-${crypto.randomBytes(4).toString('hex').toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

const hash = crypto.createHash('sha256').update(token).digest('hex');

console.log('\n=== ZombieDefend Invite Token ===');
console.log(`Token (給朋友):  ${token}`);
console.log(`SHA-256 Hash:    '${hash}',`);
console.log('\n1) 把上面的 Hash 貼進 src/config/accessGate.js 的 ALLOWED_TOKEN_HASHES 陣列並 push。');
console.log('2) 分享連結範例（朋友點開直接自動解鎖）：');
console.log(`   https://<你的GitHub帳號>.github.io/<Repo名稱>/?token=${encodeURIComponent(token)}\n`);
