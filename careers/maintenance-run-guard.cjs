#!/usr/bin/env node
'use strict';

const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Detroit', year: 'numeric', month: '2-digit', day: '2-digit'
});
const LEASE_MS = 12 * 60 * 1000;
const REQUIRED = ['vacanciesComplete', 'coreSourcesComplete', 'validationPassed',
  'publicationVerified', 'discoveryCheckpointed'];

function localDate(now) {
  const p = Object.fromEntries(formatter.formatToParts(now).map(({type, value}) => [type, value]));
  return p.year + '-' + p.month + '-' + p.day;
}

function isComplete(execution) {
  return execution?.status === 'complete' && REQUIRED.every(key => execution[key] === true) &&
    (execution.publication === 'no_change_verified' || execution.publication === 'public_matches_commit');
}

function admit({execution, now = new Date(), slot, token, anotherRunActive = false}) {
  if (!['primary', 'retry'].includes(slot) || typeof token !== 'string' || !token.trim()) {
    throw new Error('Expected primary or retry slot and a unique run token');
  }
  const date = localDate(now);
  const previous = execution?.date === date ? execution : null;
  if (anotherRunActive || (execution?.lease?.owner && Date.parse(execution.lease.expiresAt) > now.getTime())) {
    return {action: 'skip_running', date};
  }
  if (isComplete(previous)) return {action: 'skip_complete', date};
  if (slot === 'retry' && previous?.retryUsed === true) return {action: 'skip_retry_spent', date};
  // A duplicate primary launch must not become a second same-day writer.
  if (slot === 'primary' && previous?.primaryStarted === true) return {action: 'skip_primary_started', date};
  return {action: 'claim', date, execution: {
    ...(previous ?? {}),
    date, status: 'in_progress', primaryStarted: slot === 'primary' || previous?.primaryStarted === true,
    retryUsed: slot === 'retry' || previous?.retryUsed === true,
    lease: {owner: token, expiresAt: new Date(now.getTime() + LEASE_MS).toISOString()},
    lastProgressAt: previous?.lastProgressAt ?? now.toISOString()
  }};
}

function mayWrite(execution, token, now = new Date()) {
  return execution?.date === localDate(now) && execution.status === 'in_progress' &&
    typeof token === 'string' && token.length > 0 && execution.lease?.owner === token &&
    Date.parse(execution.lease.expiresAt) > now.getTime();
}

function heartbeat(execution, token, now = new Date(), madeProgress = false) {
  if (!mayWrite(execution, token, now)) throw new Error('Maintenance lease lost');
  return {...execution, lease: {owner: token, expiresAt: new Date(now.getTime() + LEASE_MS).toISOString()},
    ...(madeProgress ? {lastProgressAt: now.toISOString()} : {})};
}

module.exports = {admit, heartbeat, isComplete, localDate, mayWrite, LEASE_MS};
