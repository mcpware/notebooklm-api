import { createStore, listStores } from '/home/nicole/MyGithub/notebooklm-api/dist/tools/store-tools.js';
import { uploadDocument } from '/home/nicole/MyGithub/notebooklm-api/dist/tools/document-tools.js';
import fs from 'fs';
const J = x => (typeof x === 'string' ? JSON.parse(x) : x);
const files = JSON.parse(fs.readFileSync('/tmp/mofa_pdf/stagelist.json','utf8'));
const sl = J(await listStores());
let store = (sl.stores||[]).find(s => (s.display_name||'').includes('韓國簽證'));
let storeName = store ? store.name : J(await createStore('韓國簽證-MOFA-Vancouver')).store_name;
console.error('STORE:', storeName);
let ok=0, fail=0;
for (const f of files) {
  const base = f.split('/').pop();
  try { await uploadDocument(storeName, f, base); ok++; if(ok%10===0)console.error('up',ok); }
  catch(e){ fail++; console.error('FAIL', base, String(e).slice(0,90)); }
}
console.log(JSON.stringify({store:storeName, ok, fail, total:files.length}));
