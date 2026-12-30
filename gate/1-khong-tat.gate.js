import {it} from 'node:test';
import assert from 'node:assert/strict';
import {assertStaysAlive, listBookings, post, sendRaw, validBooking, withServer} from './helper.js';

const expectRejected = (body) =>
  withServer({}, async (server) => {
    const before = await listBookings(server);
    const reply = await post(server, body).catch(() => ({status: 'mất kết nối'}));
    await assertStaysAlive(server);
    assert.equal(reply.status, 400);
    assert.deepEqual(await listBookings(server), before, 'dữ liệu hỏng đã lọt vào cơ sở dữ liệu');
  });

it('1.1 địa chỉ hỏng (GET //) bị trả 400, máy chủ vẫn sống', () =>
  withServer({}, async (server) => {
    const reply = await sendRaw(server, ['GET // HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n']);
    await assertStaysAlive(server);
    assert.match(reply, /^HTTP\/1\.1 400 /);
  }));

it('1.2 người dùng rớt mạng giữa chừng, máy chủ vẫn sống', () =>
  withServer({}, async (server) => {
    const head = 'POST /api/bookings HTTP/1.1\r\nHost: x\r\nContent-Length: 1000\r\n\r\n';
    await sendRaw(server, [head, '{"roomId":1,'], {abort: true});
    await assertStaysAlive(server);
  }));

for (const roomId of [[1], '0x1', true, {id: 1}, null]) {
  it(`1.3 mã phòng sai kiểu ${JSON.stringify(roomId)} bị trả 400`, () => expectRejected({...validBooking, roomId}));
}

it('1.4 lặp tuần vượt năm 9999 bị trả 400, không lưu ngày méo', () =>
  expectRejected({...validBooking, date: '9999-12-30', repeatWeekly: true, weeks: 3}));

it('1.5 các trường sai kiểu hoặc JSON hỏng bị trả 400', () =>
  withServer({}, async (server) => {
    const before = await listBookings(server);
    for (const field of ['owner', 'title', 'date', 'startTime', 'endTime']) {
      for (const bad of [null, 7, [], {}, '']) {
        assert.equal((await post(server, {...validBooking, [field]: bad})).status, 400, `${field}=${JSON.stringify(bad)}`);
      }
    }
    for (const body of ['', '{bad', 'null', '[]', '7']) {
      assert.equal((await server.api('/api/bookings', {method: 'POST', body})).status, 400, `body=${body}`);
    }
    await assertStaysAlive(server);
    assert.deepEqual(await listBookings(server), before);
  }));
