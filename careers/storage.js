/* Device-local saved jobs; no network access or account. */
(function(root){
'use strict';
const key='gll-careers-saved-v1',limit=5000;
function load(storage){try{const raw=JSON.parse(storage.getItem(key)||'[]');return new Set(Array.isArray(raw)?raw.filter(x=>typeof x==='string'&&root.CareerValidation.idPattern.test(x)).slice(0,limit):[])}catch(e){return new Set()}}
function persist(storage,saved){try{storage.setItem(key,JSON.stringify([...saved]));return true}catch(e){return false}}
function clear(storage){try{storage.removeItem(key);return true}catch(e){return false}}
root.CareerStorage=Object.freeze({key,limit,load,persist,clear});
})(globalThis);
