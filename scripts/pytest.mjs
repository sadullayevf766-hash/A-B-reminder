// Qo'ng'iroqchi xizmat (Python) testlari — `npm run verify` ning bir qismi.
// .venv topilmasa — QIZIL (jim o'tib ketmaydi): avval `py -m venv .venv` va `pip install -r qongiroq/requirements.txt`.
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ildiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const nomzodlar = [
  path.join(ildiz, '.venv', 'Scripts', 'python.exe'),
  path.join(ildiz, '.venv', 'bin', 'python'),
];
const python = nomzodlar.find((p) => existsSync(p));
if (!python) {
  console.error(`[pytest] .venv topilmadi (${nomzodlar.join(' | ')}) — Python testlari yurmadi`);
  process.exit(1);
}
const r = spawnSync(python, ['-m', 'unittest', 'discover', '-s', 'qongiroq', '-p', 'test_*.py'], {
  cwd: ildiz,
  stdio: 'inherit',
});
process.exit(r.status ?? 1);
