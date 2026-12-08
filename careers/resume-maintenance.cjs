#!/usr/bin/env node
'use strict';

// Read-only queue reconstruction. The publisher still runs the shared validator.
const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');
require('./validation.js');

function plan(board, journal, now = new Date()) {
  const validator = globalThis.CareerValidation;
  const today = validator.localDate(now);
  const checked = validator.validateBoard(board, now);
  if (checked.fatal || checked.errors.length) {
    throw new Error(JSON.stringify({ fatal: checked.fatal, errors: checked.errors }));
  }
  const rows = new Map(board.jobs.map(job => [job.id, job]));
  const outcomes = journal.maintenance.outcomes;
  const sameDay = journal.date === today;
  const reconcile = new Set();
  const completed = new Set();
  const changes = journal.publication.intendedChanges || [];
  const proposals = new Map(changes.map(change => [change.id, change.proposedRecord]));
  for (const [id, evidence] of Object.entries(outcomes)) {
    const row = rows.get(id);
    let matches = false;
    if (evidence.outcome.startsWith('removed_')) {
      matches = !row;
    } else if (evidence.outcome === 'reverified') {
      matches = row && row.url === evidence.url && row.checked === journal.date &&
        row.applicationVerified === journal.date && row.verificationStatus !== 'recheck_pending';
    } else if (evidence.outcome === 'recheck_pending') {
      matches = row && row.url === evidence.url && row.verificationStatus === 'recheck_pending' &&
        row.lastAttemptedDate === journal.date && row.checked === evidence.previousChecked &&
        row.applicationVerified === evidence.previousApplicationVerified;
    }
    if (proposals.has(id) && !isDeepStrictEqual(proposals.get(id), row || null)) matches = false;
    if (matches && sameDay) completed.add(id);
    if (!matches) reconcile.add(id);
  }
  for (const job of journal.discovery.proposedAdditions || []) {
    if (!isDeepStrictEqual(job, rows.get(job.id))) reconcile.add(job.id);
    else if (sameDay) completed.add(job.id);
  }
  const queue = board.jobs.filter(job => !completed.has(job.id) && !reconcile.has(job.id));
  queue.sort((a, b) => validator.deadlineOrder(a) - validator.deadlineOrder(b) ||
    [a.checked, a.applicationVerified].sort()[0].localeCompare([b.checked, b.applicationVerified].sort()[0]) ||
    a.id.localeCompare(b.id));
  return {
    date: today,
    reconcileBeforePublication: [...reconcile],
    vacancyQueue: queue.map(job => job.id),
    staleOrExpiredIds: board.jobs.filter(job => !validator.isCurrent(job, now)).map(job => job.id),
    discoverySourcesAlreadyAttempted: sameDay ? journal.discovery.attemptedSources || [] : []
  };
}

if (require.main === module) {
  const read = name => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  process.stdout.write(JSON.stringify(plan(read('jobs.json'), read('maintenance-checkpoint.json')), null, 2) + '\n');
}
module.exports = { plan };
