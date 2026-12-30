import {it} from 'node:test';
import assert from 'node:assert/strict';
import {connect} from 'node:net';
import {assertStaysAlive, createBooking, listBookings, post, validBooking, withServer} from './helper.js';

const big = JSON.stringify({...validBooking, title: 'x'.repeat(200_000)});

it('2.1 gói tin 200 KB bị trả 413 ở cả ba đường ghi', () =>
  withServer({}, async (server) => {
    const before = await listBookings(server);
    for (const [method, path] of [
      ['POST', '/api/bookings'],
      ['PATCH', '/api/bookings/1/cancel'],
      ['PATCH', '/api/bookings/1/reschedule'],
    ]) {
      assert.equal((await server.api(path, {method, body: big})).status, 413, path);
    }
    assert.deepEqual(await listBookings(server), before);
    await assertStaysAlive(server);
  }));

it('2.2 gói tin lớn không khai báo độ dài cũng bị trả 413', () =>
  withServer({}, async (server) => {
    const body = new ReadableStream({
      start(controller) {
        for (let i = 0; i < 20; i += 1) controller.enqueue(new Uint8Array(10_000).fill(32));
        controller.close();
      },
    });
    const reply = await server.api('/api/bookings', {method: 'POST', body, duplex: 'half'});
    assert.equal(reply.status, 413);
  }));

it('2.3 gửi mãi không dừng thì máy chủ tự cắt trước 30 MB', () =>
  withServer({}, async (server) => {
    const chunk = Buffer.alloc(64 * 1024, 'x');
    const limit = 30 * 1024 * 1024;
    let sent = 0;
    const cutByServer = await new Promise((resolve) => {
      const socket = connect(server.port, '127.0.0.1');
      const pump = () => {
        while (!socket.destroyed && sent < limit) {
          sent += chunk.length;
          if (!socket.write(chunk)) return socket.once('drain', pump);
        }
        if (sent >= limit) {
          resolve(false);
          socket.destroy();
        }
      };
      socket.on('connect', () => {
        socket.write(`POST /api/bookings HTTP/1.1\r\nHost: x\r\nContent-Length: ${1024 ** 3}\r\n\r\n`);
        pump();
      });
      socket.on('error', () => {});
      socket.on('close', () => resolve(true));
      socket.resume();
    });
    assert.ok(cutByServer, 'máy chủ vẫn nhận sau 30 MB');
    await assertStaysAlive(server);
  }));

it('2.4 tiêu đề trên 200 hoặc tên trên 100 ký tự bị trả 400', () =>
  withServer({}, async (server) => {
    const before = await listBookings(server);
    assert.equal((await post(server, {...validBooking, title: 'ộ'.repeat(201)})).status, 400, 'tiêu đề 201 ký tự');
    assert.equal((await post(server, {...validBooking, owner: 'ộ'.repeat(101)})).status, 400, 'tên 101 ký tự');
    assert.deepEqual(await listBookings(server), before);
  }));

it('2.5 tiêu đề 200 ký tự và tên 100 ký tự vẫn đặt được', () =>
  withServer({}, async (server) => {
    const title = 'ộ'.repeat(200);
    const owner = 'ộ'.repeat(100);
    const [row] = await createBooking(server, {title, owner});
    assert.equal(row.title, title);
    assert.equal(row.owner, owner);
  }));
