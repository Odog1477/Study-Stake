import { supabase } from './supabase';

// The server owns the timer. The app only *displays* it, corrected for the
// difference between the phone's clock and the server's.
let offsetMs = 0;

export async function syncServerClock() {
  const sent = Date.now();
  const { data, error } = await supabase.rpc('get_server_time');
  if (error || !data) return;
  const received = Date.now();
  const server = new Date(data as string).getTime();
  offsetMs = server - (sent + received) / 2;
}

export const serverNow = () => Date.now() + offsetMs;
