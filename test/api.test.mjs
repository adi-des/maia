// Tests the API routes of the built app, with fake OpenAI and Gmail servers
// and a throwaway MongoDB. See "Tests" in the README for how to run them.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, beforeEach, describe, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { MongoClient } from 'mongodb';
import { GMAIL_USER, MONGO_URL, OPENAI_KEY, startApp } from './support/app.mjs';
import { startFakeGmail, startFakeOpenAI } from './support/fakes.mjs';

const GENERATE = '/api/generate-recipe-openai';
const REGISTER = '/api/register-interest';
const SUBMIT = '/api/submit';
const HOUR = 60 * 60 * 1000;

let openai, gmail, mongo, db, app;

before(async () => {
  mongo = new MongoClient(MONGO_URL, { serverSelectionTimeoutMS: 3000 });
  await mongo.connect().catch(() => {
    throw new Error('The tests need a throwaway MongoDB on port 27018. See "Tests" in the README.');
  });
  db = mongo.db('maia');
  openai = await startFakeOpenAI();
  gmail = await startFakeGmail();
  app = await startApp({ openai, gmail });
});

after(async () => {
  await app?.stop();
  openai?.stop();
  gmail?.stop();
  await mongo?.close();
});

beforeEach(async () => {
  openai.mode = 'ok';
  openai.calls.length = 0;
  gmail.acceptLogin = true;
  gmail.messages.length = 0;
  await db.collection('rate_limits').deleteMany({});
});

let visitors = 0;
/** A new visitor's IP address, so that one test's requests don't count against another's. */
function newVisitor() {
  visitors += 1;
  return `10.0.${visitors >> 8}.${visitors & 255}`;
}

/** Sends `body` (an object, or text to send as it is) and returns the status, headers and JSON. */
async function post(path, body, { visitor = newVisitor(), headers = {}, to = app } = {}) {
  const response = await fetch(to.url + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-real-ip': visitor, ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  const text = await response.text();
  const isJson = response.headers.get('content-type')?.includes('json');
  return { status: response.status, headers: response.headers, body: isJson ? JSON.parse(text) : text };
}

/** How many of `responses` had each status, such as { 200: 10, 429: 2 }. */
function countStatuses(responses) {
  const counts = {};
  for (const { status } of responses) counts[status] = (counts[status] ?? 0) + 1;
  return counts;
}

const repeat = (times, send) => Promise.all(Array.from({ length: times }, () => send()));

const customRecipe = { selectedView: 'custom', inputValue: 'quick vegetarian pasta' };
const guidedRecipe = {
  selectedView: 'guided',
  number: '4',
  ingredients: 'chicken, rice',
  dietary: 'gluten free',
  cookingTime: '30 minutes',
  flavorProfile: 'spicy',
  otherRequirements: 'one pan',
};
const sentAt = { unixTimestamp: 1766000000, nzDate: '18/12/2025, 8:33:20 am' };

const invalidRecipes = {
  'an empty request': {},
  'an unknown view': { selectedView: 'other', inputValue: 'pasta' },
  'custom with blank text': { selectedView: 'custom', inputValue: '   ' },
  'custom with an object instead of text': { selectedView: 'custom', inputValue: { $gt: '' } },
  'custom with more than 1000 characters': { selectedView: 'custom', inputValue: 'a'.repeat(1001) },
  'guided with every field empty': { selectedView: 'guided', ingredients: '', dietary: '' },
  'guided with a field over 200 characters': { selectedView: 'guided', ingredients: 'a'.repeat(201) },
  'guided with a number instead of text': { selectedView: 'guided', number: 4 },
};

describe('every API route', () => {
  for (const path of [GENERATE, REGISTER, SUBMIT]) {
    test(`${path} only accepts POST`, async () => {
      const response = await fetch(app.url + path);
      assert.equal(response.status, 405);
    });

    test(`${path} refuses a body that isn't JSON`, async () => {
      assert.equal((await post(path, 'hello')).status, 400);
    });

    test(`${path} refuses a body over 16 KB`, async () => {
      assert.equal((await post(path, { inputValue: 'a'.repeat(20_000) })).status, 413);
    });
  }
});

describe('generating a recipe', () => {
  test('custom: sends the text to OpenAI and returns the recipe', async () => {
    const response = await post(GENERATE, customRecipe);
    assert.equal(response.status, 200);
    assert.deepEqual(response.body, { success: true, recommendation: '## Test recipe' });

    assert.equal(openai.calls.length, 1);
    const [call] = openai.calls;
    assert.equal(call.path, '/v1/chat/completions');
    assert.equal(call.authorization, `Bearer ${OPENAI_KEY}`);
    assert.ok(call.model);
    assert.ok(call.prompt.includes(customRecipe.inputValue));
  });

  test('guided: sends every field to OpenAI', async () => {
    assert.equal((await post(GENERATE, guidedRecipe)).status, 200);
    const [{ prompt }] = openai.calls;
    assert.match(prompt, /Number of people: 4,/);
    assert.match(prompt, /Ingredients: chicken, rice,/);
    assert.match(prompt, /Dietary requirements: gluten free,/);
    assert.match(prompt, /Maximum cooking time: 30 minutes,/);
    assert.match(prompt, /Flavor profile: spicy,/);
    assert.match(prompt, /Other requirements: one pan/);
  });

  test('guided: one field is enough', async () => {
    const response = await post(GENERATE, { selectedView: 'guided', ingredients: 'chicken' });
    assert.equal(response.status, 200);
    assert.doesNotMatch(openai.calls[0].prompt, /undefined/);
  });

  for (const [name, body] of Object.entries(invalidRecipes)) {
    test(`refuses ${name}, without calling OpenAI`, async () => {
      assert.equal((await post(GENERATE, body)).status, 400);
      assert.equal(openai.calls.length, 0);
    });
  }

  for (const mode of ['error', 'empty']) {
    test(`answers 500 when OpenAI's reply is: ${mode}`, async () => {
      openai.mode = mode;
      const response = await post(GENERATE, customRecipe);
      assert.equal(response.status, 500);
      assert.deepEqual(response.body, { success: false, error: 'Error generating recommendation' });
      assert.ok(openai.calls.length > 0);
    });
  }
});

describe('registering interest', () => {
  test('saves the email address', async () => {
    const email = `${randomUUID()}@example.com`;
    assert.equal((await post(REGISTER, { email })).status, 200);
    assert.equal(await db.collection('signup_interest').countDocuments({ email }), 1);
  });

  const invalidEmails = {
    'a missing email': {},
    'an object instead of an email': { email: { $ne: null } },
    'text that is not an email': { email: 'nope' },
    'an email over 254 characters': { email: `${'a'.repeat(250)}@example.com` },
  };
  for (const [name, body] of Object.entries(invalidEmails)) {
    test(`refuses ${name}, without saving anything`, async () => {
      const count = await db.collection('signup_interest').countDocuments();
      assert.equal((await post(REGISTER, body)).status, 400);
      assert.equal(await db.collection('signup_interest').countDocuments(), count);
    });
  }
});

describe('submitting the form', () => {
  for (const recipe of [customRecipe, guidedRecipe]) {
    test(`${recipe.selectedView}: saves every field and sends one email`, async () => {
      const submission = { ...recipe, ...sentAt, email: `${randomUUID()}@example.com` };
      const response = await post(SUBMIT, submission);
      assert.equal(response.status, 200);
      assert.deepEqual(response.body, { success: true });

      const saved = await db
        .collection('submissions')
        .findOne({ email: submission.email }, { projection: { _id: 0 } });
      assert.deepEqual(saved, submission);

      assert.equal(gmail.messages.length, 1);
      const [message] = gmail.messages;
      assert.equal(message.login, GMAIL_USER);
      assert.equal(message.recipients.length, 1);
      assert.equal(message.subject, 'New Maia submission');
      assert.equal(message.text, `Submitted at ${sentAt.nzDate}`);
    });
  }

  test('works without an email address', async () => {
    assert.equal((await post(SUBMIT, { ...customRecipe, ...sentAt })).status, 200);
  });

  test('is still saved when the email to Maia fails', async () => {
    gmail.acceptLogin = false;
    const email = `${randomUUID()}@example.com`;
    assert.equal((await post(SUBMIT, { ...customRecipe, ...sentAt, email })).status, 200);
    assert.equal(gmail.messages.length, 0);
    assert.equal(await db.collection('submissions').countDocuments({ email }), 1);
  });

  const invalidSubmissions = {
    'a bad email': { ...customRecipe, ...sentAt, email: 'not-an-email' },
    'an object instead of an email': { ...customRecipe, ...sentAt, email: { $ne: null } },
    'a missing timestamp': { ...customRecipe, nzDate: sentAt.nzDate },
    'a timestamp sent as text': { ...customRecipe, ...sentAt, unixTimestamp: '1766000000' },
    'a date that is too long': { ...customRecipe, ...sentAt, nzDate: 'a'.repeat(41) },
    'no recipe fields': { selectedView: 'guided', ...sentAt },
  };
  for (const [name, body] of Object.entries(invalidSubmissions)) {
    test(`refuses ${name}, without saving or emailing`, async () => {
      const count = await db.collection('submissions').countDocuments();
      assert.equal((await post(SUBMIT, body)).status, 400);
      assert.equal(await db.collection('submissions').countDocuments(), count);
      assert.equal(gmail.messages.length, 0);
    });
  }
});

describe('rate limits', () => {
  // Counts start again on the hour. Near the end of one, wait for the next, so
  // that a test's requests all fall in the same hour.
  beforeEach(async () => {
    const timeLeft = HOUR - (Date.now() % HOUR);
    if (timeLeft < 20_000) await sleep(timeLeft + 100);
  });

  test('each visitor gets 10 recipes an hour', async () => {
    const visitor = newVisitor();
    const responses = await repeat(12, () => post(GENERATE, customRecipe, { visitor }));
    assert.deepEqual(countStatuses(responses), { 200: 10, 429: 2 });
    assert.equal(openai.calls.length, 10);

    const refused = responses.find(({ status }) => status === 429);
    assert.match(refused.body.error, /Too many requests/);
    const retryAfter = Number(refused.headers.get('retry-after'));
    assert.ok(retryAfter > 0 && retryAfter <= 3600, `Retry-After was ${retryAfter}`);

    assert.equal((await post(GENERATE, customRecipe)).status, 200, 'another visitor is unaffected');
  });

  test('a visitor cannot get around the limit with X-Forwarded-For', async () => {
    const visitor = newVisitor();
    const responses = await repeat(12, () =>
      post(GENERATE, {}, { visitor, headers: { 'x-forwarded-for': newVisitor() } }),
    );
    assert.deepEqual(countStatuses(responses), { 400: 10, 429: 2 });
  });

  test('all visitors together get 100 recipes an hour', async () => {
    const responses = await repeat(105, () => post(GENERATE, customRecipe));
    assert.deepEqual(countStatuses(responses), { 200: 100, 429: 5 });
    assert.equal(openai.calls.length, 100);
  });

  test('each visitor gets 5 sign-ups an hour', async () => {
    const visitor = newVisitor();
    const responses = await repeat(6, () => post(REGISTER, {}, { visitor }));
    assert.deepEqual(countStatuses(responses), { 400: 5, 429: 1 });
  });

  test('each visitor gets 30 submissions an hour', async () => {
    const visitor = newVisitor();
    const responses = await repeat(31, () => post(SUBMIT, {}, { visitor }));
    assert.deepEqual(countStatuses(responses), { 400: 30, 429: 1 });
  });

  test("counts expire, and don't include the visitor's IP address", async () => {
    const visitor = newVisitor();
    await post(REGISTER, {}, { visitor });
    const counts = await db.collection('rate_limits').find().toArray();
    assert.equal(counts.length, 1);
    assert.ok(!JSON.stringify(counts).includes(visitor));
    assert.ok(counts[0].expiresAt > new Date());

    const indexes = await db.collection('rate_limits').indexes();
    assert.ok(indexes.some(({ key, expireAfterSeconds }) => key.expiresAt && expireAfterSeconds === 0));
  });
});

test('when the database is down, requests are refused and OpenAI is not called', async () => {
  const appWithoutDb = await startApp({ openai, gmail, mongoUrl: 'mongodb://127.0.0.1:1/' });
  try {
    const responses = await Promise.all([
      post(GENERATE, customRecipe, { to: appWithoutDb }),
      post(REGISTER, { email: 'someone@example.com' }, { to: appWithoutDb }),
      post(SUBMIT, { ...customRecipe, ...sentAt }, { to: appWithoutDb }),
    ]);
    assert.deepEqual(countStatuses(responses), { 503: 3 });
    assert.equal(openai.calls.length, 0);
    assert.equal(gmail.messages.length, 0);
  } finally {
    await appWithoutDb.stop();
  }
});
