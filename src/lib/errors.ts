// Server functions raise short codes; turn them into something readable.
const MESSAGES: Record<string, string> = {
  not_authenticated: 'Please sign in again.',
  invalid_duration: 'That session length is not available.',
  invalid_stake: 'That stake is not available.',
  room_not_owned: 'You do not own that room yet.',
  session_already_active: 'You already have a session running.',
  staked_sessions_paused: 'Staked sessions are paused on your account (3 strikes). Practice mode is still open, and you can appeal a flag from your profile.',
  insufficient_balance: 'Not enough coins.',
  session_not_finished: 'The timer is not done yet.',
  checkin_pending: 'Answer the check-in first.',
  session_finished_claim_it: 'Time is up, claim your session instead.',
  already_owned: 'You already own that.',
  item_not_owned: 'You do not own that item.',
  appeal_already_submitted: 'You already appealed this session.',
  only_flagged_sessions: 'Only flagged sessions can be appealed.',
};

export function errorMessage(err: unknown): string {
  const raw = (err as { message?: string })?.message ?? String(err);
  for (const code of Object.keys(MESSAGES)) {
    if (raw.includes(code)) return MESSAGES[code];
  }
  return raw;
}

export function errorCode(err: unknown): string | undefined {
  const raw = (err as { message?: string })?.message ?? '';
  return Object.keys(MESSAGES).find((code) => raw.includes(code));
}
