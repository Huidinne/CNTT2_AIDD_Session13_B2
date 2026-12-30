import {it} from 'node:test';
import assert from 'node:assert/strict';
import {listBookings, post, validBooking, withServer} from './helper.js';

it('5 hai mươi người cùng đặt một giờ thì đúng một người được', () =>
  withServer({}, async (server) => {
    // The web form sends roomId as text, scripts send a number: both must hit the same room.
    const replies = await Promise.all(
      Array.from({length: 20}, (_, i) => post(server, {...validBooking, owner: `Người ${i}`, roomId: i % 2 ? 1 : '1'})),
    );
    const statuses = replies.map((reply) => reply.status).sort();
    assert.deepEqual(statuses, [201, ...Array(19).fill(409)]);
    const saved = (await listBookings(server)).filter((row) => row.date === validBooking.date);
    assert.equal(saved.length, 1);
  }));
