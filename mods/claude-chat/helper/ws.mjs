import { createHash, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";

const RFC_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const MAX_PAYLOAD = 8 * 1024 * 1024;
const HELLO_WITHIN_MS = 5000;
const OP = { text: 1, close: 8, ping: 9, pong: 10 };

/** The Sec-WebSocket-Accept value for a client key (RFC 6455). */
export function acceptKey(key) {
  return createHash("sha1").update(key + RFC_GUID).digest("base64");
}

function frameHeader(opcode, length) {
  if (length < 126) return Buffer.from([0x80 | opcode, length]);
  if (length < 65536) return Buffer.from([0x80 | opcode, 126, length >> 8, length & 255]);
  const head = Buffer.alloc(10);
  head[0] = 0x80 | opcode;
  head[1] = 127;
  head.writeBigUInt64BE(BigInt(length), 2);
  return head;
}

function serverFrame(opcode, payload) {
  return Buffer.concat([frameHeader(opcode, payload.length), payload]);
}

/** A server text frame (unmasked) holding `text`. */
export function textFrame(text) {
  return serverFrame(OP.text, Buffer.from(text, "utf8"));
}

function payloadStart(buffer) {
  const short = buffer[1] & 127;
  if (short < 126) return { length: short, at: 2 };
  if (short === 126) return buffer.length < 4 ? null : { length: buffer.readUInt16BE(2), at: 4 };
  return buffer.length < 10 ? null : { length: Number(buffer.readBigUInt64BE(2)), at: 10 };
}

function oneFrame(buffer) {
  if (buffer.length < 2) return null;
  const start = payloadStart(buffer);
  if (!start) return null;
  const masked = (buffer[1] & 128) !== 0;
  const dataAt = start.at + (masked ? 4 : 0);
  if (start.length > MAX_PAYLOAD) return { frame: { opcode: -1, masked, data: Buffer.alloc(0) }, used: buffer.length };
  if (buffer.length < dataAt + start.length) return null;
  const data = Buffer.from(buffer.subarray(dataAt, dataAt + start.length));
  if (masked) for (let i = 0; i < data.length; i++) data[i] ^= buffer[start.at + (i % 4)];
  return { frame: { opcode: buffer[0] & 15, masked, data }, used: dataAt + start.length };
}

/** Splits a buffer into whole client frames and the bytes left over; opcode -1 marks an oversized frame. */
export function readFrames(buffer) {
  const frames = [];
  let rest = buffer;
  for (let next = oneFrame(rest); next; next = oneFrame(rest)) {
    frames.push(next.frame);
    rest = rest.subarray(next.used);
  }
  return { frames, rest };
}

function sameToken(given, expected) {
  const digest = (s) => createHash("sha256").update(String(s)).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

function refuse(socket, status) {
  socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
}

function handshake(req, socket) {
  if (req.headers.origin) return refuse(socket, "403 Forbidden"), false;
  const key = req.headers["sec-websocket-key"];
  if (!key) return refuse(socket, "400 Bad Request"), false;
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${acceptKey(key)}\r\n\r\n`);
  return true;
}

function parseText(data) {
  try { return JSON.parse(data.toString("utf8")); } catch { return null; }
}

/** Runs one connection: the first text must be the hello; later texts go to onMessage. */
function runClient(socket, { token, onMessage, onReady, onGone }) {
  let buffered = Buffer.alloc(0);
  let ready = false;
  const timer = setTimeout(() => socket.destroy(), HELLO_WITHIN_MS);
  const onText = (msg) => {
    if (ready) return onMessage(msg);
    if (msg?.t !== "hello" || !sameToken(msg.token, token)) return socket.destroy();
    ready = true;
    clearTimeout(timer);
    onReady();
  };
  const onFrame = ({ opcode, masked, data }) => {
    if (!masked || opcode === -1 || opcode === OP.close) return socket.destroy();
    if (opcode === OP.ping) return socket.write(serverFrame(OP.pong, data));
    if (opcode === OP.text) onText(parseText(data));
  };
  socket.on("data", (chunk) => {
    const { frames, rest } = readFrames(Buffer.concat([buffered, chunk]));
    buffered = rest;
    frames.forEach(onFrame);
  });
  socket.on("close", () => { clearTimeout(timer); if (ready) onGone(); });
  socket.on("error", () => socket.destroy());
}

/** A WebSocket server for one client at a time that must send `{t:"hello", token}` first; text frames only. */
export function serveOne({ token, onMessage, onClose, onReady = () => {}, host = "0.0.0.0" }) {
  let client = null;
  const server = createServer((_req, res) => res.writeHead(404).end());
  server.on("upgrade", (req, socket) => {
    if (!handshake(req, socket)) return;
    runClient(socket, {
      token, onMessage,
      onReady: () => { client?.destroy(); client = socket; onReady(); },
      onGone: () => { if (client === socket) { client = null; onClose(); } },
    });
  });
  const send = (event) => client?.write(textFrame(JSON.stringify(event)));
  const close = () => { client?.destroy(); server.close(); };
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, host, () => resolve({ port: server.address().port, send, close }));
  });
}
