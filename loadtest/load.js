// Load test of the main user flows with thresholds from docs/slo.md.
//   k6 run -e BASE_URL=http://127.0.0.1:8081 loadtest/load.js
// It creates its own users and forms (prefix "loadtest") and deletes the forms
// afterwards. The accounts stay, so do not point it at a real production system.
import http from 'k6/http';
import { check, fail, sleep } from 'k6';
import exec from 'k6/execution';

const BASE = __ENV.BASE_URL || 'http://127.0.0.1:8081';
const VUS = Number(__ENV.VUS || 20);
const DURATION = __ENV.DURATION || '1m';
const FORMS = 20;
const FILLERS = 30;

export const options = {
  setupTimeout: '3m', // password hashing makes sign-up deliberately slow
  scenarios: {
    users: {
      executor: 'ramping-vus',
      startVUs: 1,
      stages: [
        { duration: '10s', target: VUS },
        { duration: DURATION, target: VUS },
        { duration: '5s', target: 0 },
      ],
    },
  },
  // Only the load phase counts, not the preparation.
  thresholds: {
    'http_req_failed{phase:load}': ['rate<0.005'],
    'http_req_duration{phase:load}': ['p(95)<300'],
  },
};

function params(token, ...expected) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const result = { headers, tags: { phase: exec.scenario ? 'load' : 'setup' } };
  if (expected.length) result.responseCallback = http.expectedStatuses(...expected);
  return result;
}

function setupParams(token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return { headers, tags: { phase: 'setup' } };
}

export function setup() {
  const run = `loadtest${Date.now()}`;
  const password = `Aa1!${run}${Math.random().toString(36).slice(2)}`;

  const signUp = (name, role) => {
    const res = http.post(`${BASE}/api/users/signup`, JSON.stringify({
      username: `${run}_${name}`, email: `${run}_${name}@example.com`, password, role,
    }), setupParams());
    if (res.status !== 201) fail(`sign-up failed: ${res.status} ${res.body}`);
    return res.json('token');
  };

  const editor = signUp('editor', 'editor');
  const forms = [];
  for (let i = 0; i < FORMS; i += 1) {
    const res = http.post(`${BASE}/api/forms`, JSON.stringify({
      title: `${run} survey ${i}`,
      questions: [{ label: 'Rating', type: 'single_choice', options: ['Good', 'Bad'], required: true }],
    }), setupParams(editor));
    if (res.status !== 201) fail(`create form failed: ${res.status} ${res.body}`);
    const form = { id: res.json('_id'), question: res.json('questions.0._id') };
    http.patch(`${BASE}/api/forms/${form.id}/status`, null, setupParams(editor));
    forms.push(form);
  }
  const fillers = [];
  for (let i = 0; i < FILLERS; i += 1) fillers.push(signUp(`filler${i}`, 'filler'));
  return { editor, forms, fillers };
}

export default function (data) {
  const n = exec.scenario.iterationInTest;
  const form = data.forms[n % FORMS];
  const roll = Math.random();

  if (roll < 0.65) {
    check(http.get(`${BASE}/api/forms`, params()), { 'list 200': (r) => r.status === 200 });
    check(http.get(`${BASE}/api/forms/${form.id}`, params()), { 'form 200': (r) => r.status === 200 });
  } else if (roll < 0.85) {
    // A second answer of the same person is refused (409), which is not an error.
    const filler = data.fillers[Math.floor(n / FORMS) % FILLERS];
    const res = http.post(`${BASE}/api/responses`, JSON.stringify({
      formId: form.id, answers: [{ questionId: form.question, value: 'Good' }],
    }), params(filler, 201, 409));
    check(res, { 'submit accepted': (r) => r.status === 201 || r.status === 409 });
  } else if (roll < 0.95) {
    check(http.get(`${BASE}/api/forms/${form.id}/stats`, params(data.editor)), { 'stats 200': (r) => r.status === 200 });
  } else {
    const res = http.post(`${BASE}/api/forms/${form.id}/exports`, null, params(data.editor, 202, 409, 429));
    if (res.status === 202) http.get(`${BASE}/api/exports/${res.json('jobId')}`, params(data.editor));
  }
  sleep(0.3);
}

export function teardown(data) {
  for (const form of data.forms) http.del(`${BASE}/api/forms/${form.id}`, null, setupParams(data.editor));
}
