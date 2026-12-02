import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const sourceDir = path.resolve(__dirname, '../../data/questions');
const targetDir = path.resolve(__dirname, '../src/data');
const files = ['private-law.json', 'accounting.json', 'economics.json'];

let synced = 0;
for (const file of files) {
  const src = path.join(sourceDir, file);
  const dst = path.join(targetDir, file);
  if (fs.existsSync(src)) {
    const raw = fs.readFileSync(src, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error(`${file} must be a JSON array`);
    }
    fs.writeFileSync(dst, JSON.stringify(parsed, null, 2) + '\n', 'utf8');
    console.log(`[sync:questions] Copied ${file}: ${parsed.length} questions`);
    synced += parsed.length;
  } else {
    console.log(`[sync:questions] Skipped ${file} (not found in data/questions/)`);
  }
}
console.log(`[sync:questions] Total synced questions: ${synced}`);
