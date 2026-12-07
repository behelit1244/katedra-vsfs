import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const sourceDir = path.resolve(__dirname, '../../data/questions');
const targetDir = path.resolve(__dirname, '../src/data');
const files = ['private-law.json', 'accounting.json', 'economics.json'];

const OPTIONAL_NULLABLE_KEYS = [
  'numericAnswer',
  'numericTolerance',
  'numericUnit',
  'inputPrompt',
  'workedSteps',
  'svgDiagram',
];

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
    const sanitized = parsed.map((q) => {
      const copy = { ...q };
      for (const k of OPTIONAL_NULLABLE_KEYS) {
        if (copy[k] === null) delete copy[k];
      }
      return copy;
    });
    fs.writeFileSync(dst, JSON.stringify(sanitized, null, 2) + '\n', 'utf8');
    console.log(`[sync:questions] Copied ${file}: ${sanitized.length} questions`);
    synced += sanitized.length;
  } else {
    console.log(`[sync:questions] Skipped ${file} (not found in data/questions/)`);
  }
}
console.log(`[sync:questions] Total synced questions: ${synced}`);
