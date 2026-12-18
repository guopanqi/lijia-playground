import {TYPES} from './records.js';

export function downloadBackup(entries) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify({format:'qixue-ledger-v1',entries})], {type:'application/json'}));
  link.download = 'qixue-' + new Date().toISOString().slice(0,10) + '.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}

export function mergeBackup(current, backup) {
  if (backup?.format !== 'qixue-ledger-v1' || !Array.isArray(backup.entries)) throw Error('invalid backup');
  const ids = new Set(current.map(e=>e.id));
  const merged = [...current];
  for (const e of backup.entries) {
    if (!TYPES.includes(e?.type) || typeof e.id !== 'string' || !/^[\w-]{1,128}$/.test(e.id)
        || typeof e.title !== 'string' || typeof e.at !== 'string' || !Number.isFinite(Date.parse(e.at))
        || (e.tags != null && !Array.isArray(e.tags))) throw Error('invalid record');
    if (!ids.has(e.id)) {
      ids.add(e.id);
      merged.push(e);
    }
  }
  return merged;
}
