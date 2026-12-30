import assert from 'node:assert/strict';
import {connect} from 'node:net';
import {setTimeout as sleep} from 'node:timers/promises';
import {startServer} from '../tests/server-helper.js';

export const validBooking = {
  roomId: 1,
  owner: 'Nam',
  title: 'Họp kiểm cổng',
  date: '2030-05-06',
  startTime: '09:00',
  endTime: '10:00',
};

// Every check gets its own server and its own temporary database,
// so one crash cannot hide or cause another.
export async function withServer(options, run) {
  const server = await startServer(options);
  try {
    return await run(server);
  } finally {
    await server.stop();
  }
}

export const post = (server, body) =>
  server.api('/api/bookings', {method: 'POST', body: JSON.stringify(body)});

export const patch = (server, path, body) =>
  server.api(path, {method: 'PATCH', body: JSON.stringify(body)});

export const listBookings = async (server) => (await server.api('/api/bookings')).body;

export async function createBooking(server, overrides = {}) {
  const before = new Set((await listBookings(server)).map((row) => row.id));
  const created = await post(server, {...validBooking, ...overrides});
  assert.equal(created.status, 201, 'không tạo được lịch để kiểm');
  return (await listBookings(server)).filter((row) => !before.has(row.id));
}

// A crash can land just after the reply, so keep looking for a moment.
export async function assertStaysAlive(server) {
  for (let i = 0; i < 5; i += 1) {
    await sleep(60);
    assert.ok(server.isRunning(), 'máy chủ đã TẮT');
  }
  assert.equal((await server.api('/api/health')).status, 200);
}

// Sends raw bytes, for requests that fetch() refuses to build. Resolves with whatever came back.
export function sendRaw(server, parts, {abort = false, gapMs = 40} = {}) {
  return new Promise((resolve) => {
    let reply = '';
    const socket = connect(server.port, '127.0.0.1', async () => {
      for (const part of parts) {
        if (socket.destroyed) return;
        socket.write(part);
        await sleep(gapMs);
      }
      if (abort) socket.destroy();
    });
    socket.setTimeout(5000, () => socket.destroy());
    socket.on('data', (chunk) => (reply += chunk));
    socket.on('error', () => {});
    socket.on('close', () => resolve(reply));
  });
}
