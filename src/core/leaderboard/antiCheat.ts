import type { ClinicalTelemetry } from './clinicalService';

export interface ClinicalIntegrityInput {
  wpm: number;
  accuracy: number;
  charCount: number;
  telemetry: ClinicalTelemetry;
}

export function validateClinicalRunIntegrity(args: ClinicalIntegrityInput): {
  valid: boolean;
} {
  const { wpm, accuracy, charCount, telemetry } = args;

  if (!Number.isFinite(wpm) || wpm <= 0 || wpm > 200) {
    return { valid: false };
  }
  if (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100) {
    return { valid: false };
  }
  if (!Number.isFinite(charCount) || charCount <= 0 || Math.abs(charCount - wpm) > 5) {
    return { valid: false };
  }

  const samples = Number(telemetry?.sample_count ?? 0);
  const meanIki = Number(telemetry?.mean_iki ?? 0);
  const stdIki = Number(telemetry?.std_iki ?? 0);
  const minIki = Number(telemetry?.min_iki ?? 0);

  if (
    !Number.isFinite(samples) ||
    !Number.isFinite(meanIki) ||
    !Number.isFinite(stdIki) ||
    !Number.isFinite(minIki)
  ) {
    return { valid: false };
  }

  if (charCount >= 10 && samples < Math.floor(charCount * 1.4)) {
    return { valid: false };
  }
  if (samples >= 10 && minIki < 5) {
    return { valid: false };
  }
  if (samples >= 15 && stdIki < 12) {
    return { valid: false };
  }
  if (samples >= 20 && meanIki < 120) {
    return { valid: false };
  }

  return { valid: true };
}
