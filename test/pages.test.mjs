// Tests that the built app's pages load, with the right title and security
// headers. See "Tests" in the README for how to run them.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { startApp } from './support/app.mjs';

let app;
before(async () => {
  app = await startApp();
});
after(() => app?.stop());

const pages = [
  { path: '/', status: 200, title: 'Maia' },
  { path: '/about', status: 200, title: 'About · Maia' },
  { path: '/signup', status: 200, title: 'Sign up · Maia' },
  { path: '/no-such-page', status: 404, title: 'Page not found · Maia' },
];

for (const { path, status, title } of pages) {
  test(`page ${path} has the right status, title and security headers`, async () => {
    const response = await fetch(app.url + path);
    assert.equal(response.status, status);
    const titles = [...(await response.text()).matchAll(/<title[^>]*>([^<]*)<\/title>/g)];
    assert.deepEqual(titles.map((match) => match[1]), [title]);

    const policy = response.headers.get('content-security-policy') ?? '';
    assert.match(policy, /default-src 'self'/);
    assert.match(policy, /object-src 'none'/);
    assert.match(policy, /frame-ancestors 'none'/);
    assert.doesNotMatch(policy, /unsafe-eval/);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(response.headers.get('x-frame-options'), 'DENY');
    assert.equal(response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  });
}
