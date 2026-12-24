import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '30s', target: 20 }, // Ramp up to 20 users
    { duration: '1m', target: 20 },  // Stay at 20 users
    { duration: '30s', target: 0 },  // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'], // 95% of requests must complete below 500ms
    http_req_failed: ['rate<0.01'],   // Error rate must be less than 1%
  },
};

const BASE_URL = 'http://localhost:8000/api/v1';

export default function () {
  // 1. Health check
  let res = http.get(`${BASE_URL}/health`);
  check(res, { 'health status is 200': (r) => r.status === 200 });

  // 2. Login
  const loginPayload = JSON.stringify({
    email: 'test@example.com',
    password: 'Password123!'
  });
  const headers = { 'Content-Type': 'application/json' };
  
  res = http.post(`${BASE_URL}/auth/login`, loginPayload, { headers });
  check(res, { 'login status is 200': (r) => r.status === 200 });
  
  // Note: For a real load test, we would extract the JWT token here
  // and pass it in subsequent authenticated requests via Authorization header.
  // Example: 
  // const token = res.json('data.token');
  // const authHeaders = { ...headers, Authorization: `Bearer ${token}` };

  const authHeaders = headers; // Replace with actual token parsing if seeded users are available

  // 3. Dashboard
  res = http.get(`${BASE_URL}/users/dashboard`, { headers: authHeaders });
  // check(res, { 'dashboard status is 200': (r) => r.status === 200 });

  // 4. Interviews creation
  const interviewPayload = JSON.stringify({ role: 'Software Engineer', company: 'Tech Inc' });
  res = http.post(`${BASE_URL}/interviews`, interviewPayload, { headers: authHeaders });
  
  sleep(1);
}
