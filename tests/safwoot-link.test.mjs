import assert from 'node:assert/strict';
import { SAFWOOT, parseSafwootHello, safwootItem, safwootApply, parseTenderStudy } from '../core.js';

const keyOf = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, '-');

function makeStudy(overrides = {}) {
  const raw = {
    schema: 'afaqy-tender-study/v1',
    generatedAt: '2026-12-27T09:00:00Z',
    tool: 'Safwoot',
    tenders: [{
      subject: 'Smart Sensors Project Alpha',
      etimadNo: '260100001234',
      entity: 'Entity One',
      dates: {
        askDue: { date: '2027-01-05', time: '11:00' },
        due: { date: '2027-01-15', time: '10:00' },
        visit: { date: '2027-01-08', time: '09:00' },
        openAt: { date: '2027-01-16', time: '' },
      },
      fees: 500,
      bond: '1%',
      value: 250000,
      ...overrides,
    }],
  };
  const parsed = parseTenderStudy(raw);
  assert.equal(parsed.error, undefined);
  return parsed.tenders[0];
}

// 1. SAFWOOT constant
assert.deepEqual(SAFWOOT, { schema: 'safwoot-portal-link/v1', base: 'http://127.0.0.1:47650' });

// 2. parseSafwootHello valid payload, trimming to 40 chars, whole counts >= 0
{
  const ok = parseSafwootHello({
    schema: SAFWOOT.schema,
    app: 'Safwoot',
    version: '1.2.3',
    radar: { tenders: 42, pulledAt: '2026-12-27T10:30' },
    register: { tenders: 7 },
  });
  assert.deepEqual(ok, { version: '1.2.3', pulledAt: '2026-12-27T10:30', radar: 42, register: 7 });

  const longText = 'v'.repeat(60);
  const longTime = '2026-12-27T10:30:00.0000000000000000000000000Z';
  const cut = parseSafwootHello({
    schema: SAFWOOT.schema,
    app: 'Safwoot',
    version: longText,
    radar: { tenders: -5, pulledAt: longTime },
    register: { tenders: 3.5 },
  });
  assert.equal(cut.version.length, 40);
  assert.equal(cut.pulledAt.length, 40);
  assert.equal(cut.radar, 0);
  assert.equal(cut.register, 0);

  const sparse = parseSafwootHello({ schema: SAFWOOT.schema, app: 'Safwoot' });
  assert.deepEqual(sparse, { version: '', pulledAt: '', radar: 0, register: 0 });

  const badCounts = parseSafwootHello({
    schema: SAFWOOT.schema,
    app: 'Safwoot',
    version: 123,
    radar: { tenders: '10', pulledAt: null },
    register: { tenders: Infinity },
  });
  assert.deepEqual(badCounts, { version: '', pulledAt: '', radar: 0, register: 0 });
}

// 3. parseSafwootHello rejects wrong schema, wrong app, or non-object
for (const bad of [
  null,
  undefined,
  'hello',
  [],
  {},
  { schema: 'other/v1', app: 'Safwoot' },
  { schema: SAFWOOT.schema, app: 'OtherApp' },
]) {
  assert.deepEqual(parseSafwootHello(bad), { error: 'schema' });
}

// 4. safwootItem creates a new register row and applies the study with 'safwoot' sources
{
  const study = makeStudy();
  const row = safwootItem(study, '2026-12-27', keyOf);
  assert.equal(row.id, 'smart-sensors-project-alpha');
  assert.equal(row.subject, 'Smart Sensors Project Alpha');
  assert.equal(row.date, '2026-12-27');
  assert.equal(row.stage, 'received');
  assert.equal(row.stageAt, '2026-12-27');
  assert.equal(row.manual, true);
  assert.equal(row.etimadNo, '260100001234');
  assert.equal(row.entity, 'Entity One');
  assert.equal(row.due, '2027-01-15');
  assert.equal(row.dueTime, '10:00');
  assert.equal(row.askDue, '2027-01-05');
  assert.equal(row.askDueTime, '11:00');
  assert.equal(row.visit, '2027-01-08');
  assert.equal(row.openAt, '2027-01-16');
  assert.equal(row.fees, 500);
  assert.equal(row.bond, '1%');
  assert.equal(row.value, 250000);
  assert.deepEqual(row.dateSources, {
    due: 'safwoot',
    askDue: 'safwoot',
    visit: 'safwoot',
    openAt: 'safwoot',
  });
  assert.deepEqual(row.fieldSources, {
    etimadNo: 'safwoot',
    fees: 'safwoot',
    bond: 'safwoot',
    value: 'safwoot',
    entity: 'safwoot',
  });

  // Applying the same study twice gives an empty patch the second time
  const again = safwootApply(row, study, '2026-12-27T12:00:00Z');
  assert.deepEqual(again.patch, {});
  assert.deepEqual(again.filled, []);
  assert.deepEqual(again.differs, []);
}

// 5. safwootItem with minimal study keeps dates empty and sources empty
{
  const minimal = makeStudy({ etimadNo: '', entity: '', dates: {}, fees: null, bond: '', value: null });
  const row = safwootItem(minimal, '2026-12-27', keyOf);
  assert.equal(row.stage, 'received');
  assert.equal(row.manual, true);
  assert.equal(row.due, '');
  assert.equal(row.askDue, '');
  assert.equal(row.visit, '');
  assert.equal(row.openAt, '');
  assert.deepEqual(row.dateSources, {});
  assert.deepEqual(row.fieldSources, {});
}

// 6. safwootApply updates Safwoot-sourced dates and entity when changed, and does not mutate input
{
  const first = makeStudy();
  const row = safwootItem(first, '2026-12-27', keyOf);
  const snap = structuredClone(row);

  const updated = makeStudy({
    entity: 'Entity Two',
    dates: {
      askDue: { date: '2027-01-05', time: '11:00' },
      due: { date: '2027-01-22', time: '14:30' },
      visit: { date: '2027-01-08', time: '09:00' },
      openAt: { date: '2027-01-23', time: '' },
    },
  });

  const res = safwootApply(row, updated, '2026-12-28T08:00:00Z');
  assert.deepEqual(row, snap); // input not mutated
  assert.equal(res.patch.due, '2027-01-22');
  assert.equal(res.patch.dueTime, '14:30');
  assert.equal(res.patch.openAt, '2027-01-23');
  assert.equal(res.patch.entity, 'Entity Two');
  assert.equal(res.patch.askDue, undefined);
  assert.equal(res.patch.visit, undefined);
  assert.equal(res.patch.dateSources.due, 'safwoot');
  assert.equal(res.patch.dateSources.openAt, 'safwoot');
  assert.equal(res.patch.fieldSources.entity, 'safwoot');
  assert.deepEqual(res.differs, []);

  // Repeat apply of the updated study produces an empty patch
  const next = { ...row, ...res.patch };
  const repeat = safwootApply(next, updated, '2026-12-28T09:00:00Z');
  assert.deepEqual(repeat.patch, {});
  assert.deepEqual(repeat.differs, []);
}

// 7. safwootApply updates time on a Safwoot-sourced timed date (same day, new hour)
{
  const first = makeStudy();
  const row = safwootItem(first, '2026-12-27', keyOf);
  const newHour = makeStudy({
    dates: {
      askDue: { date: '2027-01-05', time: '11:00' },
      due: { date: '2027-01-15', time: '15:00' },
      visit: { date: '2027-01-08', time: '09:00' },
      openAt: { date: '2027-01-16', time: '' },
    },
  });
  const res = safwootApply(row, newHour);
  assert.equal(res.patch.due, '2027-01-15');
  assert.equal(res.patch.dueTime, '15:00');
  assert.equal(res.patch.dateSources.due, 'safwoot');
  assert.deepEqual(res.differs, []);
  assert.deepEqual(safwootApply({ ...row, ...res.patch }, newHour).patch, {});
}

// 8. safwootApply never overwrites manager-typed or other-file values; lists them in differs
{
  const row = {
    id: 'smart-sensors-project-alpha',
    subject: 'Smart Sensors Project Alpha',
    date: '2026-12-27',
    from: 'tenders@alpha.example.invalid',
    owner: 'Engineer One',
    stage: 'screen',
    etimadNo: '260100001234',
    entity: 'Manual Entity',
    due: '2027-01-10',
    dueTime: '12:00',
    askDue: '2027-01-03',
    askDueTime: '',
    visit: '2027-01-06',
    openAt: '',
    fees: 300,
    bond: '2%',
    value: null,
    dateSources: { due: 'manual', askDue: 'mail', visit: 'analyzer' },
    fieldSources: { fees: 'analyzer' },
  };
  const snap = structuredClone(row);
  const study = makeStudy();
  const res = safwootApply(row, study, '2026-12-27T13:00:00Z');

  assert.deepEqual(row, snap); // input not mutated
  // Protected fields are not changed
  assert.equal(res.patch.due, undefined);
  assert.equal(res.patch.askDue, undefined);
  assert.equal(res.patch.visit, undefined);
  assert.equal(res.patch.entity, undefined);
  assert.equal(res.patch.fees, undefined);
  assert.equal(res.patch.bond, undefined);
  // Empty fields are filled and marked 'safwoot'
  assert.equal(res.patch.openAt, '2027-01-16');
  assert.equal(res.patch.value, 250000);
  assert.equal(res.patch.dateSources.openAt, 'safwoot');
  assert.equal(res.patch.fieldSources.value, 'safwoot');
  // Existing non-safwoot sources are preserved
  assert.equal(res.patch.dateSources.due, 'manual');
  assert.equal(res.patch.dateSources.askDue, 'mail');
  assert.equal(res.patch.dateSources.visit, 'analyzer');
  assert.equal(res.patch.fieldSources.fees, 'analyzer');

  // Differences are reported for all conflicting protected fields
  const diffByField = Object.fromEntries(res.differs.map((d) => [d.field, d]));
  assert.deepEqual(diffByField.due, { field: 'due', have: '2027-01-10', study: '2027-01-15' });
  assert.deepEqual(diffByField.askDue, { field: 'askDue', have: '2027-01-03', study: '2027-01-05' });
  assert.deepEqual(diffByField.visit, { field: 'visit', have: '2027-01-06', study: '2027-01-08' });
  assert.deepEqual(diffByField.entity, { field: 'entity', have: 'Manual Entity', study: 'Entity One' });
  assert.deepEqual(diffByField.fees, { field: 'fees', have: '300', study: '500' });
  assert.deepEqual(diffByField.bond, { field: 'bond', have: '2%', study: '1%' });

  // Second apply after merging patch gives an empty patch (differs still reported, nothing written)
  const again = safwootApply({ ...row, ...res.patch }, study, '2026-12-27T14:00:00Z');
  assert.deepEqual(again.patch, {});
  assert.equal(again.differs.length, 6);
}
