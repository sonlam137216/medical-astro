import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { createDb } from '../src/lib/db.ts';
import { buildSnapshot, isSnapshot } from '../src/lib/snapshot.ts';
import { isGa4MeasurementId, normalizeGa4Fields } from '../src/lib/google-analytics.ts';
import { testDb } from './helpers/sqlite.ts';

test('GA4: trims IDs, empty disables, rejects executable markup and other tag types', () => {
  const row: Record<string, unknown> = { ga4_measurement_id: ' G-ABC1234567 ' };
  assert.deepEqual(normalizeGa4Fields(row), {});
  assert.equal(row.ga4_measurement_id, 'G-ABC1234567');
  for (const empty of ['', '   ', null, undefined]) {
    const row: Record<string, unknown> = { ga4_measurement_id: empty };
    assert.deepEqual(normalizeGa4Fields(row), {});
    assert.equal(row.ga4_measurement_id, null);
  }
  for (const bad of [
    'AW-123',
    'GTM-123',
    'G-',
    'G-abc123',
    'G-ABC/1',
    '<script>',
    'G-' + 'A'.repeat(21),
  ]) {
    assert.ok(normalizeGa4Fields({ ga4_measurement_id: bad }).ga4_measurement_id, bad);
    assert.equal(isGa4MeasurementId(bad), false);
  }
});

test('GA4: DB to published snapshot, independent of Ads, clearing and old snapshots', async () => {
  const { raw, sql } = testDb();
  raw.prepare("INSERT INTO site_settings (id, site_name) VALUES (1, 'Melatec')").run();
  const db = createDb(sql, { actorId: null, audit: false });
  const old = await buildSnapshot(db);
  assert.equal(old.site?.ga4MeasurementId, undefined);
  assert.ok(isSnapshot(old));
  raw.prepare('UPDATE site_settings SET ga4_measurement_id = ?').run('G-ABC1234567');
  const published = await buildSnapshot(db);
  assert.equal(published.site?.ga4MeasurementId, 'G-ABC1234567');
  assert.equal(published.site?.googleAds, undefined);
  assert.ok(isSnapshot(JSON.parse(JSON.stringify(published))));
  for (const bad of ['AW-123', 'G-', '<script>', '', null, 123]) {
    assert.equal(
      isSnapshot({ ...published, site: { ...published.site, ga4MeasurementId: bad } }),
      false,
    );
  }
  for (const bad of ['AW-123', 'G-', '<script>', 'G-a', 'G-A\n', 'G-' + 'A'.repeat(21)]) {
    assert.throws(
      () => raw.prepare('UPDATE site_settings SET ga4_measurement_id = ?').run(bad),
      /CHECK/,
    );
  }
  raw.prepare('UPDATE site_settings SET ga4_measurement_id = NULL').run();
  assert.deepEqual(await buildSnapshot(db), old);
});

test('GA4 migration preserves the existing hard-coded property in existing site details', () => {
  const raw = new DatabaseSync(':memory:');
  try {
    for (const file of readdirSync('db/migrations')
      .sort()
      .filter((name) => name < '0030'))
      raw.exec(readFileSync(`db/migrations/${file}`, 'utf8'));
    raw.prepare("INSERT INTO site_settings (id, site_name) VALUES (1, 'Melatec')").run();
    raw.exec(readFileSync('db/migrations/0030_ga4.sql', 'utf8'));
    assert.equal(
      raw.prepare('SELECT ga4_measurement_id FROM site_settings').get()?.ga4_measurement_id,
      'G-SPEN3SLJ27',
    );
  } finally {
    raw.close();
  }
});
