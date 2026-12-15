#!/usr/bin/env node
/**
 * ElevenLabs Sound Effects CLI for ZombieDefend (Node 24 native fetch, zero deps).
 *
 * Reads ELEVENLABS_API_KEY from process.env or local gitignored `.env`.
 *
 * Usage:
 *   node tools/elevenlabs-sfx.mjs --check
 *   node tools/elevenlabs-sfx.mjs --out assets/audio/sfx-demo.mp3 --prompt "arcade laser zap" --duration 1.0
 *   node tools/elevenlabs-sfx.mjs --out assets/audio/sfx-loop.mp3 --prompt "retro battle chiptune loop" --duration 8 --loop
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function loadDotEnv() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key] && val) process.env[key] = val;
  }
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--check' || arg === '--help' || arg === '-h' || arg === '--loop') {
      out[arg.replace(/^-+/, '')] = true;
    } else if (arg.startsWith('--')) {
      const k = arg.slice(2);
      out[k] = argv[i + 1];
      i += 1;
    }
  }
  return out;
}

function printHelp() {
  console.log(`
ZombieDefend ElevenLabs Sound Effects Tool

Commands:
  node tools/elevenlabs-sfx.mjs --check
      Verify API key connection and show ElevenLabs plan & remaining quota.

  node tools/elevenlabs-sfx.mjs --out <path.mp3> --prompt "<text>" [--duration 1.5] [--influence 0.35] [--loop]
      Generate an MP3 sound effect via ElevenLabs Sound Generation API and save it.

API Key setup:
  Put ELEVENLABS_API_KEY=<your-key> inside ZombieDefend-main/.env (gitignored)
  or set the ELEVENLABS_API_KEY environment variable.
`);
}

async function checkConnection(apiKey) {
  const res = await fetch('https://api.elevenlabs.io/v1/user/subscription', {
    headers: { 'xi-api-key': apiKey },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`ElevenLabs auth check failed (${res.status}): ${text.slice(0, 200)}`);
  }
  const sub = await res.json();
  const used = sub.character_count ?? 0;
  const limit = sub.character_limit ?? 0;
  const remaining = Math.max(0, limit - used);
  console.log('✅ ElevenLabs 連線成功！');
  console.log(`   方案 Tier:      ${sub.tier || 'unknown'}`);
  console.log(`   狀態 Status:    ${sub.status || 'unknown'}`);
  console.log(`   已用／總額度:   ${used.toLocaleString()} / ${limit.toLocaleString()}（剩餘 ${remaining.toLocaleString()}）`);
}

async function generateSfx(apiKey, opts) {
  const prompt = String(opts.prompt || '').trim();
  const outRel = String(opts.out || '').trim();
  if (!prompt || !outRel) {
    throw new Error('Missing required flags: --out <path.mp3> and --prompt "<description>"');
  }
  const body = {
    text: prompt,
    prompt_influence: opts.influence != null ? Math.max(0, Math.min(1, Number(opts.influence))) : 0.35,
  };
  if (opts.duration != null) {
    body.duration_seconds = Math.max(0.5, Math.min(22, Number(opts.duration)));
  }
  if (opts.loop) {
    body.loop = true;
  }

  const res = await fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`ElevenLabs sound-generation failed (${res.status}): ${text.slice(0, 240)}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const outAbs = path.isAbsolute(outRel) ? outRel : path.join(ROOT, outRel);
  fs.mkdirSync(path.dirname(outAbs), { recursive: true });
  fs.writeFileSync(outAbs, buf);
  console.log(`✅ 已生成音效 (${(buf.length / 1024).toFixed(1)} KB): ${outAbs}`);
}

async function main() {
  loadDotEnv();
  const args = parseArgs(process.argv.slice(2));
  if (args.help || args.h || (!args.check && !args.prompt)) {
    printHelp();
    process.exit(0);
  }
  const apiKey = (process.env.ELEVENLABS_API_KEY || '').trim();
  if (!apiKey) {
    console.error('❌ 找不到 ELEVENLABS_API_KEY。請把 Key 填入專案根目錄的 .env（已設 .gitignore 不會上傳 GitHub）。');
    process.exit(1);
  }
  if (args.check) {
    await checkConnection(apiKey);
    return;
  }
  await generateSfx(apiKey, args);
}

main().catch((err) => {
  console.error('❌', err.message || err);
  process.exit(1);
});
