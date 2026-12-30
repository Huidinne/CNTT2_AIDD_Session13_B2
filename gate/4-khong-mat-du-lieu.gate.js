import {it} from 'node:test';
import assert from 'node:assert/strict';
import {createBooking, listBookings, patch, sendRaw, validBooking, withServer} from './helper.js';

const changeRows = (rows, ids, change) => rows.map((row) => (ids.includes(row.id) ? {...row, ...change} : row));

it('4.1 hủy lịch chỉ đổi trạng thái, khởi động lại vẫn còn', () =>
  withServer({}, async (server) => {
    const [target] = await createBooking(server);
    const before = await listBookings(server);
    assert.equal((await patch(server, `/api/bookings/${target.id}/cancel`, {})).status, 200);
    const expected = changeRows(before, [target.id], {status: 'cancelled'});
    assert.deepEqual(await listBookings(server), expected);
    await server.restart();
    assert.deepEqual(await listBookings(server), expected);
  }));

it('4.2 đổi giờ chỉ đổi hai ô giờ, khởi động lại vẫn còn', () =>
  withServer({}, async (server) => {
    const [target] = await createBooking(server);
    const before = await listBookings(server);
    const times = {startTime: '14:00', endTime: '15:00'};
    assert.equal((await patch(server, `/api/bookings/${target.id}/reschedule`, times)).status, 200);
    const expected = changeRows(before, [target.id], times);
    assert.deepEqual(await listBookings(server), expected);
    await server.restart();
    assert.deepEqual(await listBookings(server), expected);
  }));

it('4.3 đổi giờ bị từ chối thì lịch cũ còn nguyên', () =>
  withServer({}, async (server) => {
    const [target] = await createBooking(server);
    await createBooking(server, {startTime: '11:00', endTime: '12:00'});
    const before = await listBookings(server);
    const path = `/api/bookings/${target.id}/reschedule`;
    assert.equal((await patch(server, path, {startTime: '11:30', endTime: '12:30'})).status, 409);
    assert.equal((await patch(server, path, {startTime: '12:00', endTime: '11:00'})).status, 400);
    assert.equal((await patch(server, path, {})).status, 400);
    assert.deepEqual(await listBookings(server), before);
  }));

it('4.4 hủy các buổi còn lại không đụng buổi trước và chuỗi khác', () =>
  withServer({}, async (server) => {
    const series = await createBooking(server, {repeatWeekly: true, weeks: 4});
    await createBooking(server, {repeatWeekly: true, weeks: 4, roomId: 2});
    const before = await listBookings(server);
    const reply = await patch(server, `/api/bookings/${series[2].id}/cancel`, {scope: 'following'});
    assert.equal(reply.status, 200);
    const cancelled = [series[2].id, series[3].id];
    assert.deepEqual(await listBookings(server), changeRows(before, cancelled, {status: 'cancelled'}));
  }));

it('4.5 chữ tiếng Việt bị cắt giữa hai gói mạng vẫn lưu đúng', () =>
  withServer({}, async (server) => {
    const title = 'Họp đội Thiết kế';
    const body = Buffer.from(JSON.stringify({...validBooking, title}));
    const middleOfLetter = body.indexOf(Buffer.from('ọ')) + 1;
    const head = `POST /api/bookings HTTP/1.1\r\nHost: x\r\nConnection: close\r\nContent-Length: ${body.length}\r\n\r\n`;
    const reply = await sendRaw(server, [head, body.subarray(0, middleOfLetter), body.subarray(middleOfLetter)]);
    assert.match(reply, /^HTTP\/1\.1 201 /);
    assert.equal((await listBookings(server)).at(-1).title, title);
  }));
