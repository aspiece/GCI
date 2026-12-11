#!/usr/bin/env node
'use strict';
// Single-writer transfer for the existing primary/retry invocation. Pure state
// transitions; callers must persist with current checkpoint SHA and read back.
const {mayWrite,localDate,LEASE_MS}=require('./maintenance-run-guard.cjs');
const valid=s=>typeof s==='string'&&s.trim().length>0;
function transfer(execution,{fromOwner,toOwner,handoffId,slot},now=new Date()){
 if(!mayWrite(execution,fromOwner,now)||!valid(toOwner)||toOwner===fromOwner||!valid(handoffId)||execution.publisherHandoff)throw Error('Missing exclusive scheduled writer or outstanding handoff');
 if(!['primary','retry'].includes(slot)||slot==='primary'&&execution.primaryStarted!==true||slot==='retry'&&execution.retryUsed!==true)throw Error('Scheduled slot not admitted');
 return {...execution,publisherMode:'scheduled_maintenance',publisherHandoff:handoffId,publisherTransfer:{fromOwner,toOwner,handoffId,slot,date:localDate(now),transferredAt:now.toISOString()},lease:{owner:toOwner,expiresAt:new Date(now.getTime()+LEASE_MS).toISOString()},lastProgressAt:now.toISOString()};
}
function authorize(execution,packet,now=new Date()){
 if(!packet||!valid(packet.id)||packet.date!==localDate(now)||!mayWrite(execution,packet.leaseOwner,now)||execution.publisherHandoff!==packet.id)throw Error('Missing matching active publication lease');
 if(execution.publisherMode==='owner_authorized_migration')return true;
 const t=execution.publisherTransfer;
 if(execution.publisherMode!=='scheduled_maintenance'||!t||t.toOwner!==packet.leaseOwner||t.handoffId!==packet.id||t.date!==packet.date||!valid(t.fromOwner)||t.fromOwner===t.toOwner||!Number.isFinite(Date.parse(t.transferredAt))||Date.parse(t.transferredAt)>now.getTime()||!(t.slot==='primary'&&execution.primaryStarted===true||t.slot==='retry'&&execution.retryUsed===true))throw Error('Missing admitted scheduled writer transfer');
 return true;
}
module.exports={transfer,authorize};
