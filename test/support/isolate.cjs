// Loaded into the app before it starts (see app.mjs), to keep the tests away
// from real services:
// - smtp.gmail.com leads to the fake mail server on this machine.
// - Any other connection that would leave this machine is refused. Next.js
//   loads a developer's own local settings, so this makes sure that a real key
//   or database address in them is never used.
const dns = require('node:dns');
const net = require('node:net');

const GMAIL = 'smtp.gmail.com';
const GMAIL_PORT = 465;
const LOCAL_HOSTS = ['127.0.0.1', '::1', 'localhost'];
const fakeSmtpPort = Number(process.env.FAKE_SMTP_PORT);

// nodemailer looks up Gmail's address itself, then falls back to dns.lookup.
const { resolve4, resolve6 } = dns.Resolver.prototype;
dns.Resolver.prototype.resolve4 = function (hostname, ...rest) {
  if (hostname !== GMAIL) return resolve4.call(this, hostname, ...rest);
  process.nextTick(rest.at(-1), null, ['127.0.0.1']);
};
dns.Resolver.prototype.resolve6 = function (hostname, ...rest) {
  if (hostname !== GMAIL) return resolve6.call(this, hostname, ...rest);
  process.nextTick(rest.at(-1), Object.assign(new Error('No IPv6 address'), { code: dns.NODATA }));
};
const { lookup } = dns;
dns.lookup = function (hostname, ...rest) {
  return lookup.call(this, hostname === GMAIL ? '127.0.0.1' : hostname, ...rest);
};

// Every TCP and TLS connection goes through here.
const { connect } = net.Socket.prototype;
net.Socket.prototype.connect = function (...args) {
  const [target, host] = Array.isArray(args[0]) ? args[0] : args;
  const options = typeof target === 'object' ? target : { host };
  if (typeof options.host === 'string' && !LOCAL_HOSTS.includes(options.host)) {
    const error = new Error(`Tests can't connect to ${options.host}`);
    console.error(error.message);
    process.nextTick(() => this.destroy(error));
    return this;
  }
  if (options.port === GMAIL_PORT) options.port = fakeSmtpPort;
  return connect.apply(this, args);
};
