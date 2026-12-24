import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '30s', target: 500 },  // Ramp up to 500 users
    { duration: '1m', target: 500 },   // Hold at 500 users
    { duration: '30s', target: 1000 }, // Spike to 1,000 users
    { duration: '30s', target: 0 },    // Ramp down to 0
  ],
};

export default function () {
  const res = http.get('https://quiz-arena-eta-inky.vercel.app/');
  check(res, { 'status is 200': (r) => r.status === 200 });
  sleep(1);
}