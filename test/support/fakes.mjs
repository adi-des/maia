// Stand-ins for the outside services Maia uses. They run on this machine and
// record what the app sends them.
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import tls from 'node:tls';

async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
}

/** A fake OpenAI chat API. Set `mode` to 'ok', 'empty' or 'error' to choose its reply. */
export async function startFakeOpenAI() {
  const fake = { mode: 'ok', calls: [] };
  const server = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    const { model, messages } = JSON.parse(body);
    fake.calls.push({
      path: req.url,
      authorization: req.headers.authorization,
      model,
      prompt: messages[0].content,
    });

    res.setHeader('content-type', 'application/json');
    if (fake.mode === 'error') {
      res.statusCode = 500;
      return res.end(JSON.stringify({ error: { message: 'Test error', type: 'server_error' } }));
    }
    const content = fake.mode === 'empty' ? '' : '## Test recipe';
    res.end(
      JSON.stringify({
        id: 'test',
        object: 'chat.completion',
        created: 0,
        model,
        choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content } }],
      }),
    );
  });
  fake.url = `http://127.0.0.1:${await listen(server)}/v1`;
  fake.stop = () => {
    server.close();
    server.closeAllConnections();
  };
  return fake;
}

/**
 * A fake Gmail: SMTP over TLS, with a certificate for smtp.gmail.com made for
 * this run (`certFile`). Set `acceptLogin` to false to make it refuse logins.
 */
export async function startFakeGmail() {
  const dir = mkdtempSync(join(tmpdir(), 'maia-test-'));
  const keyFile = join(dir, 'key.pem');
  const certFile = join(dir, 'cert.pem');
  execFileSync(
    'openssl',
    [
      ...['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1'],
      ...['-subj', '/CN=smtp.gmail.com', '-addext', 'subjectAltName=DNS:smtp.gmail.com'],
      ...['-keyout', keyFile, '-out', certFile],
    ],
    { stdio: 'pipe' },
  );

  const fake = { acceptLogin: true, messages: [], certFile };
  const sockets = new Set();
  const server = tls.createServer(
    { key: readFileSync(keyFile), cert: readFileSync(certFile) },
    (socket) => {
      sockets.add(socket);
      socket.on('close', () => sockets.delete(socket));
      socket.on('error', () => {});
      talkSmtp(socket, fake);
    },
  );
  fake.port = await listen(server);
  fake.stop = () => {
    server.close();
    for (const socket of sockets) socket.destroy();
    rmSync(dir, { recursive: true, force: true });
  };
  return fake;
}

// Just enough of SMTP for nodemailer to log in and send a message.
function talkSmtp(socket, fake) {
  let buffer = '';
  let message = { recipients: [] };
  let dataLines = null; // the message so far, while one is being sent
  const reply = (...lines) => socket.write(lines.map((line) => `${line}\r\n`).join(''));

  const handle = (line) => {
    if (dataLines) {
      if (line !== '.') return dataLines.push(line);
      const [headers, ...body] = dataLines.join('\n').split('\n\n');
      message.subject = /^Subject: (.*)$/im.exec(headers)?.[1];
      message.text = body.join('\n\n').trim();
      fake.messages.push(message);
      message = { login: message.login, recipients: [] };
      dataLines = null;
      return reply('250 OK');
    }

    const [verb, ...rest] = line.split(' ');
    switch (verb.toUpperCase()) {
      case 'EHLO':
        return reply('250-smtp.gmail.com', '250 AUTH PLAIN');
      case 'AUTH':
        if (!fake.acceptLogin) return reply('535 Username and Password not accepted');
        // "PLAIN <base64 of \0user\0password>"
        message.login = Buffer.from(rest[1] ?? '', 'base64').toString().split('\0')[1];
        return reply('235 Accepted');
      case 'MAIL':
        return reply('250 OK');
      case 'RCPT':
        message.recipients.push(rest.join(' '));
        return reply('250 OK');
      case 'DATA':
        dataLines = [];
        return reply('354 Go ahead');
      case 'QUIT':
        reply('221 Bye');
        return socket.end();
      default:
        return reply('502 Unrecognized command');
    }
  };

  reply('220 smtp.gmail.com ESMTP');
  socket.on('data', (chunk) => {
    buffer += chunk;
    const lines = buffer.split('\r\n');
    buffer = lines.pop();
    lines.forEach(handle);
  });
}
