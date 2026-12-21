export const BOARD_MIN_ACCURACY = 90;
export const PENDING_GUEST_CLAIM_STORAGE_KEY = 'shuangpin_pulse_guest_claim_v1';
export const LEGACY_PENDING_CLINICAL_STORAGE_KEY = 'shuangpin_pulse_pending_clinical_v1';
export const PENDING_CALLSIGN_STORAGE_KEY = 'shuangpin_pulse_pending_callsign_v1';

export function hasPendingGuestClaim(): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    return Boolean(localStorage.getItem(PENDING_GUEST_CLAIM_STORAGE_KEY));
  } catch {
    return false;
  }
}

export function hasPendingCallsign(): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    const val = localStorage.getItem(PENDING_CALLSIGN_STORAGE_KEY);
    return Boolean(val && val.trim().length >= 2);
  } catch {
    return false;
  }
}
