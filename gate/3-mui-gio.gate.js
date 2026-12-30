import {it} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createBooking, listBookings, patch, withServer} from './helper.js';

// 18:30 UTC on 06/05 is 01:30 on 07/05 in Vietnam, but still 06/05 in Los Angeles
// and already 08:30 on 07/05 in Kiritimati. Reading the machine's own clock gives a wrong answer.
const now = '2030-05-06T18:30:00Z';
const zones = {
  'Asia/Ho_Chi_Minh': -420,
  UTC: 0,
  'America/Los_Angeles': 420,
  'Pacific/Kiritimati': -840,
};
const clock = new URL('./frozen-clock.mjs', import.meta.url).href;

for (const [zone, offset] of Object.entries(zones)) {
  it(`3 máy chủ đặt ở ${zone} cho cùng kết quả theo giờ Việt Nam`, () => {
    const seen = spawnSync(process.execPath, ['-p', `new Date('${now}').getTimezoneOffset()`], {
      env: {...process.env, TZ: zone},
      encoding: 'utf8',
    }).stdout.trim();
    assert.equal(Number(seen), offset, 'máy này không đổi được múi giờ nên phép kiểm không có giá trị');

    return withServer({env: {TZ: zone, GATE_NOW: now}, nodeArgs: ['--import', clock]}, async (server) => {
      const [yesterday] = await createBooking(server, {date: '2030-05-06', startTime: '23:00', endTime: '23:30'});
      const [started] = await createBooking(server, {date: '2030-05-07', startTime: '01:00', endTime: '01:45'});
      const [upcoming] = await createBooking(server, {date: '2030-05-07', startTime: '02:00', endTime: '03:00'});
      const series = await createBooking(server, {date: '2030-10-28', repeatWeekly: true, weeks: 3});

      const move = (row, startTime, endTime) =>
        patch(server, `/api/bookings/${row.id}/reschedule`, {startTime, endTime}).then((reply) => reply.status);
      const cancel = (row) => patch(server, `/api/bookings/${row.id}/cancel`, {}).then((reply) => reply.status);

      assert.deepEqual(
        {
          moveYesterday: await move(yesterday, '22:00', '22:30'),
          moveStarted: await move(started, '05:00', '05:30'),
          moveUpcoming: await move(upcoming, '04:00', '05:00'),
          cancelYesterday: await cancel(yesterday),
          cancelStarted: await cancel(started),
          cancelUpcoming: await cancel(upcoming),
          seriesDates: series.map((row) => row.date),
          storedTimes: (await listBookings(server))
            .filter((row) => row.date.startsWith('2030-05'))
            .map((row) => `${row.date} ${row.startTime}-${row.endTime} ${row.status}`),
        },
        {
          moveYesterday: 409,
          moveStarted: 409,
          moveUpcoming: 200,
          cancelYesterday: 409,
          cancelStarted: 409,
          cancelUpcoming: 200,
          seriesDates: ['2030-10-28', '2030-11-04', '2030-11-11'],
          storedTimes: [
            '2030-05-06 23:00-23:30 booked',
            '2030-05-07 01:00-01:45 booked',
            '2030-05-07 04:00-05:00 cancelled',
          ],
        },
      );
    });
  });
}
