export type SessionStatus = 'active' | 'success' | 'forfeit' | 'cheat';
export type FlagReason = 'left_app' | 'missed_checkin' | 'no_completion';
export type ItemType = 'room' | 'outfit';

export interface Wallet {
  user_id: string;
  balance: number;
  strikes: number;
  staked_paused: boolean;
  updated_at: string;
}

export interface StudySession {
  id: string;
  user_id: string;
  pool_id: string | null;
  duration_min: number;
  stake: number;
  room_id: string;
  status: SessionStatus;
  flag_reason: FlagReason | null;
  payout: number | null;
  started_at: string;
  ends_at: string;
  ended_at: string | null;
}

export interface Transaction {
  id: string;
  type: 'stake' | 'payout' | 'refund' | 'purchase';
  amount: number;
  session_id: string | null;
  note: string | null;
  created_at: string;
}

export interface CatalogItem {
  item_type: ItemType;
  item_id: string;
  name: string;
  price: number;
  sort_order: number;
}

export interface Equipped {
  room_id: string;
  outfit_id: string;
}

export interface AppConfig {
  allowed_durations: number[];
  allowed_stakes: number[];
  strike_limit: number;
  checkin_window_seconds: number;
  house_cut_bps: number;
}

export interface PoolSummary {
  status: 'open' | 'running' | 'settled';
  join_closes_at: string;
  stake: number;
  members: number;
  active: number;
  finished: number;
  forfeited: number;
  flagged: number;
  forfeit_total: number;
  share_per_winner: number | null;
}

export interface Appeal {
  id: string;
  session_id: string;
  status: 'pending' | 'approved' | 'denied';
  created_at: string;
}
