// Embed one clean painted Vite build so the pilot opens directly from disk.
import fs from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(process.argv[2]);
const destination = path.resolve(process.argv[3]);
const assets = path.join(root, 'assets');
let page = await fs.readFile(path.join(root, 'painted.html'), 'utf8');
const modules = {};
const resources = {};
const types = { '.jpg':'image/jpeg', '.png':'image/png', '.json':'application/json' };

async function pack(directory) {
  for (const entry of await fs.readdir(directory, {withFileTypes:true})) {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) { await pack(filename); continue; }
    const bytes = await fs.readFile(filename);
    const ext = path.extname(filename);
    if (ext === '.js') {
      const source = bytes.toString().replace(/(["'`])\.\/([\w.-]+\.js)\1/g, '"painted/$2"');
      modules['painted/'+entry.name] = 'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
    } else if (ext === '.css') {
      page = page.replace(/<link rel="stylesheet"[^>]+>/, () => '<style>'+bytes.toString()+'</style>');
    } else if (ext !== '.md') {
      const url = '/'+path.relative(root, filename).split(path.sep).join('/');
      resources[url] = [types[ext] ?? 'application/octet-stream',bytes.toString('base64')];
    }
  }
}
await pack(assets);
const entry = page.match(/<script type="module"[^>]+src="\/assets\/([^"]+)"[^>]*><\/script>/);
if (!entry) throw new Error('Missing Vite module entry');
const boot = `<script>
const packed=${JSON.stringify(resources)};
const resolved=new Map();
window.paintedAssetURL=path=>{
  if (!packed[path]) return path;
  if (!resolved.has(path)) {
    const [type,encoded]=packed[path];
    const raw=atob(encoded);
    const bytes=new Uint8Array(raw.length);
    for (let i=0;i<bytes.length;i++) bytes[i]=raw.charCodeAt(i);
    resolved.set(path,URL.createObjectURL(new Blob([bytes],{type})));
    delete packed[path][1];
  }
  return resolved.get(path);
};
</script><script type="importmap">${JSON.stringify({imports:modules})}</script>
<script type="module">import 'painted/${entry[1]}';</script>`;
await fs.writeFile(destination,page.replace(entry[0],()=>boot));