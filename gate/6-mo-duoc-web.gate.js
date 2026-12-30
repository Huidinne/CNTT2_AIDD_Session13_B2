import {it} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {sendRaw, withServer} from './helper.js';

const root = fileURLToPath(new URL('..', import.meta.url));

it('6.1 bản đóng gói mới dựng mở được từ chính máy chủ', () => {
  const vite = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url));
  const build = spawnSync(process.execPath, [vite, 'build'], {cwd: root, encoding: 'utf8'});
  assert.equal(build.status, 0, build.stderr);

  return withServer({}, async (server) => {
    const page = await fetch(server.baseUrl);
    const html = await page.text();
    assert.equal(page.status, 200);
    const files = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1]);
    assert.ok(files.some((file) => file.endsWith('.js')) && files.some((file) => file.endsWith('.css')));
    for (const file of files) assert.equal((await fetch(server.baseUrl + file)).status, 200, file);
  });
});

it('6.2 không tải được mã nguồn hay cơ sở dữ liệu qua đường dẫn vòng', () =>
  withServer({}, async (server) => {
    for (const path of ['/../server/db.js', '/..%2fserver%2fdb.js', '/..%5cserver%5cdb.js', '/server/data.db']) {
      const reply = await sendRaw(server, [`GET ${path} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`]);
      assert.match(reply, /^HTTP\/1\.1 40[034] /, path);
    }
  }));
