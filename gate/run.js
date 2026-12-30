// Release gate: npm run gate. Exit code 0 = "CHO LÊN", 1 = "CHƯA CHO LÊN".
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

const checks = [
  ['1. Máy chủ không tắt vì dữ liệu hỏng', ['gate/1-khong-tat.gate.js']],
  ['2. Dữ liệu quá lớn bị từ chối', ['gate/2-qua-lon.gate.js']],
  ['3. Không phụ thuộc múi giờ máy chủ', ['gate/3-mui-gio.gate.js']],
  ['4. Hủy hoặc sửa không mất dữ liệu', ['gate/4-khong-mat-du-lieu.gate.js']],
  ['5. Không đặt trùng phòng', ['gate/5-khong-trung-phong.gate.js']],
  ['6. Web đóng gói và mở được', ['gate/6-mo-duoc-web.gate.js']],
  ['7. Bộ test sẵn có vẫn xanh', []],
];

const realData = ['data.db', 'data.db-journal', 'data.db-wal'].map((name) =>
  fileURLToPath(new URL(`../server/${name}`, import.meta.url)),
);
const fingerprint = () =>
  realData
    .map((path) => (existsSync(path) ? createHash('sha256').update(readFileSync(path)).digest('hex') : 'không có'))
    .join('|');

const runCheck = ([name, files]) =>
  new Promise((resolve) => {
    let output = '';
    const child = spawn(
      process.execPath,
      ['--test', '--test-reporter=tap', '--test-timeout=60000', ...files],
      {cwd: root},
    );
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('close', (code) => {
      const total = Number(output.match(/^# tests (\d+)/m)?.[1] ?? 0);
      const passed = Number(output.match(/^# pass (\d+)/m)?.[1] ?? 0);
      // A check that ran nothing or skipped something proves nothing, so it does not pass.
      const ok = code === 0 && total > 0 && passed === total;
      resolve({name, ok, total, passed, output});
    });
  });

const reasonFor = (output, line) => {
  const block = output.slice(output.indexOf(line)).split('\n  ...')[0];
  const [, inline, text] = block.match(/^ +error: (?:'(.*)'|\|-\r?\n([\s\S]*?)\n +code:)/m) ?? [];
  return (inline ?? text ?? 'xem chi tiết bằng node --test').replace(/\s+/g, ' ').trim().slice(0, 160);
};

const before = fingerprint();
const results = await Promise.all(checks.map(runCheck));
const untouched = before === fingerprint();

console.log('\nCỔNG KIỂM TRƯỚC KHI ĐƯA WEB LÊN MẠNG\n');
for (const {name, ok, total, passed, output} of results) {
  console.log(`${ok ? 'ĐẠT  ' : 'TRƯỢT'}  ${name}  (${passed}/${total})`);
  if (ok) continue;
  const failures = output.match(/^ *not ok \d+ - .*$/gm) ?? [];
  if (failures.length === 0) console.log(output);
  for (const line of failures) {
    console.log(`         ✗ ${line.replace(/^ *not ok \d+ - /, '')}`);
    console.log(`             ${reasonFor(output, line)}`);
  }
}
console.log(`${untouched ? 'ĐẠT  ' : 'TRƯỢT'}  8. Dữ liệu thật server/data.db không bị đụng`);

const allowed = untouched && results.every(({ok}) => ok);
console.log(`\nKẾT LUẬN: ${allowed ? 'CHO LÊN' : 'CHƯA CHO LÊN'}`);
process.exitCode = allowed ? 0 : 1;
