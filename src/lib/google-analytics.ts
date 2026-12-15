// Accept a GA4 web-stream Measurement ID, never executable tag markup.
export const GA4_MEASUREMENT_ID_RE = /^G-[A-Z0-9]{1,20}$/;

export function isGa4MeasurementId(value: unknown): value is string {
  return typeof value === 'string' && GA4_MEASUREMENT_ID_RE.test(value);
}

export function normalizeGa4Fields(row: Record<string, unknown>): Record<string, string> {
  const id = String(row.ga4_measurement_id ?? '').trim();
  if (id && !isGa4MeasurementId(id))
    return {
      ga4_measurement_id:
        'Enter only the GA4 Measurement ID, for example G-SPEN3SLJ27. Do not paste a script or a Google Ads ID.',
    };
  row.ga4_measurement_id = id || null;
  return {};
}
