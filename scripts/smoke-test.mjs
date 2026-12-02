// End-to-end smoke test of the real backend, through the same API the app uses.
// Creates a throwaway account, then: wallet -> shop -> a 1-minute staked
// session with check-ins -> success; and a second session given up early.
//
// Usage: node scripts/smoke-test.mjs
// Reads EXPO_PUBLIC_SUPABASE_URL / _ANON_KEY from .env. Refuses to run against
// anything but a local Supabase unless --allow-hosted is passed.
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = Object.fromEntries(
  readFileSync(new URL('../.env', import.meta.url), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith('#') && l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
);
const url = env.EXPO_PUBLIC_SUPABASE_URL;
const key = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const host = new URL(url).hostname;
const local = host === 'localhost' || host === '127.0.0.1' || /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(host);
if (!local && !process.argv.includes('--allow-hosted')) {
  console.error(`Refusing to run against non-local Supabase (${host}). Pass --allow-hosted to override.`);
  process.exit(2);
}

const sb = createClient(url, key, { auth: { persistSession: false } });
let failures = 0;
const check = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!cond) failures++;
};
const rpc = async (fn, args) => {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
  return data;
};
const wallet = async () => (await sb.from('wallets').select('*').single()).data;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 0. Anonymous callers are refused.
{
  const { error } = await sb.rpc('start_session', { p_duration_min: 1, p_stake: 10, p_room_id: 'library' });
  check(!!error, 'anonymous start_session is refused');
}

// 1. Sign up.
const email = `smoke+${Date.now()}@example.com`;
const { data: auth, error: authErr } = await sb.auth.signUp({ email, password: 'smoke-test-password' });
check(!authErr && !!auth.session, `sign-up works (${email})`);
if (!auth.session) process.exit(1);

let w = await wallet();
check(w?.balance === 150 && w?.strikes === 0, 'new account starts with 150 coins, 0 strikes');

// 2. Shop.
await rpc('purchase_cosmetic', { p_item_type: 'room', p_item_id: 'night' });
await rpc('equip_cosmetic', { p_item_type: 'room', p_item_id: 'night' });
w = await wallet();
check(w.balance === 90, 'buying Night Sky costs 60');

// 3. A 1-minute staked session, answering check-ins like the app does.
const config = (await sb.from('app_config').select('allowed_durations').single()).data;
if (!config.allowed_durations.includes(1)) {
  console.log('SKIP  1-minute sessions not enabled (run `npx supabase db reset` to load seed.sql)');
} else {
  const s = await rpc('start_session', { p_duration_min: 1, p_stake: 10, p_room_id: 'night' });
  check(s.status === 'active', 'staked session starts');
  check((await wallet()).balance === 80, 'stake is debited');
  let early = null;
  try { await rpc('complete_session', { p_session: s.id }); } catch (e) { early = e.message; }
  check(/session_not_finished/.test(early ?? ''), 'server refuses an early finish');

  let answered = 0;
  const endsAt = new Date(s.ends_at).getTime();
  process.stdout.write('      running session (~60s)');
  while (Date.now() < endsAt + 2000) {
    const due = await rpc('get_due_checkin', { p_session: s.id });
    if (due.status !== 'active') break;
    if (due.checkin_id) { await rpc('answer_checkin', { p_checkin: due.checkin_id }); answered++; }
    process.stdout.write('.');
    await sleep(3000);
  }
  console.log('');
  check(answered >= 1, `answered ${answered} check-in(s)`);
  const done = await rpc('complete_session', { p_session: s.id });
  check(done.status === 'success' && done.payout >= 10, 'session completes; stake returned');
  check((await wallet()).balance >= 90, 'balance restored after success');

  // Reward calculation: wait for the pool to settle (its join window may
  // outlast a 1-minute session), then check the payout against the rule.
  let pool = await rpc('get_pool_summary', { p_pool: s.pool_id });
  const waited = pool.status !== 'settled';
  if (waited) process.stdout.write('      waiting for pool to settle');
  for (let i = 0; i < 60 && pool.status !== 'settled'; i++) {
    await sleep(3000);
    await rpc('refresh_my_state');
    pool = await rpc('get_pool_summary', { p_pool: s.pool_id });
    process.stdout.write('.');
  }
  if (waited) console.log('');
  check(pool.status === 'settled', 'pool settles');
  const final = (await sb.from('sessions').select('payout').eq('id', s.id).single()).data;
  check(final.payout === 10 + (pool.share_per_winner ?? 0),
    `payout = stake + share (${final.payout} = 10 + ${pool.share_per_winner ?? 0}; ${pool.members} in pool, ${pool.forfeit_total} forfeited)`);
  const { data: rows } = await sb.from('transactions').select('type,amount,note').eq('session_id', s.id);
  const sum = rows.reduce((a, t) => a + t.amount, 0);
  check(rows.some((t) => t.type === 'stake' && t.amount === -10) && rows.some((t) => t.type === 'payout' && t.amount === 10),
    'coin history records the stake and its return');
  check(sum === final.payout - 10, `session's coin history nets to its winnings (${sum})`);
}

// 4. Give up early.
const s2 = await rpc('start_session', { p_duration_min: 25, p_stake: 10, p_room_id: 'library' });
const f = await rpc('forfeit_session', { p_session: s2.id });
w = await wallet();
check(f.status === 'forfeit' && f.payout === 0, 'giving up early forfeits the stake');

// 5. History is consistent.
const { data: tx } = await sb.from('transactions').select('amount');
const ledger = 150 + tx.reduce((a, t) => a + t.amount, 0);
check(ledger === w.balance, `wallet (${w.balance}) matches transaction history (${ledger})`);

await sb.auth.signOut();
console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
process.exit(failures ? 1 : 0);
