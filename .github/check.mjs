// 올려 둔 실행 파일을 켜서, 이 저장소의 새 버전을 받아 서버가 켜지고 꺼지는지 본다
import { spawn } from 'node:child_process';
import { readFileSync, mkdtempSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// 방금 올린 파일 그대로 시험한다 (GitHub 쪽 사본은 몇 분 늦을 수 있다)
createServer((q, r) => { try { r.end(readFileSync(join('.', q.url))); } catch { r.writeHead(404).end(); } }).listen(3999, '127.0.0.1').unref();
const want = JSON.parse(readFileSync('latest.json')).version, home = mkdtempSync(join(tmpdir(), 'lsw 그림 '));
const exe = process.platform === 'win32' ? 'download/LiveSketchWorld.exe' : 'app/LiveSketchWorld.app/Contents/MacOS/LiveSketchWorld';
const wait = ms => new Promise(r => setTimeout(r, ms)), panel = 'http://localhost:3900';
const launch = async source => {
  const child = spawn(exe, [], { stdio: 'inherit', env: { ...process.env, LSW_HOME: home, LSW_SOURCE: source, LSW_NO_BROWSER: '1' } });
  child.on('error', e => { console.error(e); process.exit(1); });
  let s; for (let i = 0; i < 180; i++) { await wait(1000); s = await fetch(panel + '/status').then(r => r.json()).catch(() => null); if (s && (s.step === 'ready' || s.error) || child.exitCode !== null) break; }
  console.log(JSON.stringify(s), 'exit', child.exitCode);
  if (s?.version !== want || s.error) process.exit(1);
  return child;
};
const quit = async child => {
  await fetch(panel + '/quit', { method: 'POST', headers: { origin: panel } }); await wait(2500);
  if (child.exitCode === null || await fetch('http://127.0.0.1:3000/').then(() => true, () => false)) { console.error('안 꺼짐'); process.exit(1); }
};
let c = await launch('http://127.0.0.1:3999/');
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const sent = await fetch('http://127.0.0.1:3000/submit-coloring', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dinoType: 'cat', imageData: png }) });
if (!sent.ok || readdirSync(join(home, 'data', 'uploads')).length !== 1) { console.error('그림 저장 실패'); process.exit(1); }
const opened = await fetch(panel + '/do/drawings', { method: 'POST', headers: { origin: panel } });
if (!opened.ok || !(await (await fetch(panel)).text()).includes('아이들 그림 보기')) { console.error('그림 폴더 단추 실패', opened.status); process.exit(1); }
await quit(c);
await quit(await launch('http://127.0.0.1:1/'));             // 인터넷이 없을 때
console.log('통과', process.platform, process.arch); process.exit(0);
