import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const page = await read('src/page.html');
const css = await read('src/style.css');
const scripts = await Promise.all(['vendor/three.min.js', 'src/config.js', 'src/models.js', 'src/preview.js', 'src/main.js'].map(read));
const script = scripts.join('\n;\n').replace(/<\/script/gi, '<\\/script');
const hash = text => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;
const result = page.replace('SCRIPT_HASH', hash(script)).replace('STYLE_HASH', hash(css))
  .replace('<!--STYLE-->', () => `<style>${css}</style>`).replace('<!--SCRIPT-->', () => `<script>${script}</script>`);
await writeFile(new URL('index.html', import.meta.url), result);
console.log(`已生成 index.html（${Buffer.byteLength(result)} 字节）`);
