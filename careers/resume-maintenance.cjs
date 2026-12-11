#!/usr/bin/env node
'use strict';

// Read-only queue reconstruction. The publisher still runs the shared validator.
const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');
require('./validation.js');

const olderSuccessfulDate = job => job.checked < job.applicationVerified ? job.checked : job.applicationVerified;

function effectiveCutoff(job, validator) {
  // Refresh eligibility ends at Detroit midnight starting calendar day seven.
  // Add six ISO calendar days, then reuse the validator's Detroit end-of-day
  // conversion. Adding elapsed hours to Detroit midnight would be wrong on DST changes.
  const finalVisibleDay = new Date(olderSuccessfulDate(job) + 'T00:00:00Z');
  finalVisibleDay.setUTCDate(finalVisibleDay.getUTCDate() + 6);
  const freshnessCutoff = validator.deadlineOrder({ deadline: finalVisibleDay.toISOString().slice(0, 10) });
  const dateOnlyDeadline = validator.deadlineOrder({ deadline: job.deadline });
  const exactDeadline = validator.deadlineOrder({ deadlineAt: job.deadlineAt });
  return Math.min(freshnessCutoff, dateOnlyDeadline, exactDeadline);
}

function plan(board, journal, now = new Date()) {
  const validator = globalThis.CareerValidation;
  const today = validator.localDate(now);
  const checked = validator.validateBoard(board, now);
  if (checked.fatal || checked.errors.length) {
    throw new Error(JSON.stringify({ fatal: checked.fatal, errors: checked.errors }));
  }
  const rows = new Map(board.jobs.map(job => [job.id, job]));
  const sameDay = journal?.date === today;
  const outcomes = sameDay ? journal.maintenance?.outcomes || {} : {};
  const reconcile = new Set();
  const completed = new Set();
  const changes = sameDay ? journal.publication?.intendedChanges || [] : [];
  const proposals = new Map(changes.map(change => [change.id, change.proposedRecord]));
  const observedToday = e => typeof e?.observedAt === 'string' &&
    Number.isFinite(Date.parse(e.observedAt)) && Date.parse(e.observedAt) <= now.getTime() &&
    validator.localDate(new Date(e.observedAt)) === today;
  for (const [id, evidence] of Object.entries(outcomes)) {
    const row = rows.get(id);
    const exactRenewal = evidence?.outcome === 'reverified' && observedToday(evidence) &&
      row && row.url === evidence.url && row.checked === today &&
      row.applicationVerified === today && row.verificationStatus !== 'recheck_pending' &&
      validator.isCurrent(row, now);
    const exactRemoval = typeof evidence?.outcome === 'string' &&
      evidence.outcome.startsWith('removed_') && observedToday(evidence) && !row;
    const proposalMatches = !proposals.has(id) || isDeepStrictEqual(proposals.get(id), row || null);
    if ((exactRenewal || exactRemoval) && proposalMatches) completed.add(id);
    // An unresolved observation is research work, not automatically a data conflict.
    // A conflicting staged change is separately flagged and never applied blindly.
    if (!proposalMatches || (evidence?.outcome === 'reverified' && !exactRenewal) ||
        (typeof evidence?.outcome === 'string' && evidence.outcome.startsWith('removed_') && !exactRemoval)) {
      reconcile.add(id);
    }
  }
  for (const [id, proposed] of proposals) {
    if (!isDeepStrictEqual(proposed, rows.get(id) || null)) reconcile.add(id);
  }
  for (const job of sameDay ? journal.discovery?.proposedAdditions || [] : []) {
    if (!isDeepStrictEqual(job, rows.get(job.id))) reconcile.add(job.id);
    // A staged addition alone does not establish current-day verification.
  }
  // All unresolved stored rows stay in the vacancy queue, including those that
  // require reconciliation before a write. A new Detroit day starts a fresh pass.
  const queue = board.jobs.filter(job => !completed.has(job.id));
  const cutoffs = new Map(queue.map(job => [job.id, effectiveCutoff(job, validator)]));
  queue.sort((a, b) => cutoffs.get(a.id) - cutoffs.get(b.id) ||
    olderSuccessfulDate(a).localeCompare(olderSuccessfulDate(b)) ||
    a.id.localeCompare(b.id));
  return {
    date: today,
    stored: board.jobs.length,
    reconciledToday: board.jobs.filter(j => completed.has(j.id)).length,
    reconcileBeforePublication: [...reconcile],
    vacancyQueue: queue.map(job => job.id),
    staleOrExpiredIds: board.jobs.filter(job => !validator.isCurrent(job, now)).map(job => job.id),
    discoverySourcesAlreadyAttempted: sameDay ? journal.discovery?.attemptedSources || [] : []
  };
}

if (require.main === module) {
  const read = name => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  process.stdout.write(JSON.stringify(plan(read('jobs.json'), read('maintenance-checkpoint.json')), null, 2) + '\n');
}
module.exports = { plan };
