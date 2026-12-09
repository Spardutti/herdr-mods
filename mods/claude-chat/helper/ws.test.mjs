import { test } from "node:test";
import { request } from "node:http";
import { expect } from "../../../test-support/expect.js";
import { acceptKey, readFrames, serveOne, textFrame } from "./ws.mjs";

const MASK = [1, 2, 3, 4];

function clientFrame(text, { opcode = 1, masked = true } = {}) {
  const data = Buffer.from(text);
  const len = data.length < 126 ? [data.length] : [126, data.length >> 8, data.length & 255];
  const body = masked ? data.map((b, i) => b ^ MASK[i % 4]) : data;
  return Buffer.concat([Buffer.from([0x80 | opcode, (masked ? 128 : 0) | len[0], ...len.slice(1), ...(masked ? MASK : [])]), body]);
}

const texts = ({ frames }) => frames.map((f) => f.data.toString());

test("acceptKey of the RFC 6455 example key is its example answer", () => {
  expect(acceptKey("dGhlIHNhbXBsZSBub25jZQ==")).toBe("s3pPLMBiTxaQ9kYGzzhZRbK+xOo=");
});

test("readFrames of a masked 'hi' frame yields ['hi'] and no bytes left", () => {
  const out = readFrames(clientFrame("hi"));
  expect([texts(out), out.rest.length]).toEqual([["hi"], 0]);
});

test("readFrames of two frames in one buffer yields both in order", () => {
  expect(texts(readFrames(Buffer.concat([clientFrame("a"), clientFrame("b")])))).toEqual(["a", "b"]);
});

test("readFrames of half a frame yields nothing and keeps all its bytes", () => {
  const half = clientFrame("hello").subarray(0, 5);
  const out = readFrames(half);
  expect([out.frames.length, out.rest.length]).toEqual([0, 5]);
});

test("readFrames of a 200-byte payload reads the 16-bit length", () => {
  expect(texts(readFrames(clientFrame("x".repeat(200))))).toEqual(["x".repeat(200)]);
});

test("readFrames marks a frame over 8 MiB with opcode -1", () => {
  const head = Buffer.alloc(14);
  head[0] = 0x81;
  head[1] = 128 | 127;
  head.writeBigUInt64BE(BigInt(8 * 1024 * 1024 + 1), 2);
  expect(readFrames(head).frames[0].opcode).toBe(-1);
});

test("textFrame('hi') is bytes 81 02 68 69", () => {
  expect([...textFrame("hi")]).toEqual([0x81, 2, 0x68, 0x69]);
});

test("textFrame of 300 bytes uses the 16-bit length", () => {
  expect([...textFrame("y".repeat(300)).subarray(0, 4)]).toEqual([0x81, 126, 1, 44]);
});

async function connect(port) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/`);
  await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
  return ws;
}

const closed = (ws) => new Promise((ok) => { ws.onclose = ok; });

test("a client with the right token gets events and its messages reach onMessage", async () => {
  const got = [];
  const server = await serveOne({ token: "s3cret", host: "127.0.0.1", onMessage: (m) => got.push(m), onClose: () => {} });
  const ws = await connect(server.port);
  const first = new Promise((ok) => { ws.onmessage = (e) => ok(JSON.parse(e.data)); });
  ws.send(JSON.stringify({ t: "hello", token: "s3cret" }));
  ws.send(JSON.stringify({ t: "send", text: "hi" }));
  await new Promise((ok) => setTimeout(ok, 50));
  server.send({ t: "busy", busy: true });
  expect([await first, got]).toEqual([{ t: "busy", busy: true }, [{ t: "send", text: "hi" }]]);
  ws.close();
  server.close();
});

test("a client whose hello has the wrong token is closed and onMessage never runs", async () => {
  const got = [];
  const server = await serveOne({ token: "s3cret", host: "127.0.0.1", onMessage: (m) => got.push(m), onClose: () => {} });
  const ws = await connect(server.port);
  const gone = closed(ws);
  ws.send(JSON.stringify({ t: "hello", token: "wrong" }));
  ws.send(JSON.stringify({ t: "send", text: "hi" }));
  await gone;
  expect(got).toEqual([]);
  server.close();
});

test("a request with an Origin header is refused with 403", async () => {
  const server = await serveOne({ token: "s3cret", host: "127.0.0.1", onMessage: () => {}, onClose: () => {} });
  const headers = { Connection: "Upgrade", Upgrade: "websocket", "Sec-WebSocket-Key": "dGhlIHNhbXBsZSBub25jZQ==", "Sec-WebSocket-Version": "13", Origin: "https://evil.example" };
  const status = await new Promise((ok) => {
    const req = request({ host: "127.0.0.1", port: server.port, headers });
    req.on("response", (res) => ok(res.statusCode));
    req.on("upgrade", () => ok(101));
    req.end();
  });
  expect(status).toBe(403);
  server.close();
});

test("onClose runs when a ready client leaves", async () => {
  let left = false;
  const server = await serveOne({ token: "t", host: "127.0.0.1", onMessage: () => {}, onClose: () => { left = true; } });
  const ws = await connect(server.port);
  ws.send(JSON.stringify({ t: "hello", token: "t" }));
  await new Promise((ok) => setTimeout(ok, 50));
  ws.close();
  await new Promise((ok) => setTimeout(ok, 50));
  expect(left).toBe(true);
  server.close();
});

for (const [length, head] of [[125, [0x81, 125]], [126, [0x81, 126, 0, 126]], [65535, [0x81, 126, 255, 255]], [65536, [0x81, 127, 0, 0, 0, 0, 0, 1, 0, 0]]]) {
  test(`textFrame of ${length} bytes starts ${head.join(" ")}`, () => {
    expect([...textFrame("z".repeat(length)).subarray(0, head.length)]).toEqual(head);
  });
}

test("readFrames reads a frame exactly at 8 MiB", () => {
  const data = Buffer.alloc(8 * 1024 * 1024, 120);
  const head = Buffer.from([0x81, 127, 0, 0, 0, 0, 0, 0x80, 0, 0]);
  expect(readFrames(Buffer.concat([head, data])).frames[0].opcode).toBe(1);
});

test("an unmasked client frame closes the connection", async () => {
  const server = await serveOne({ token: "t", host: "127.0.0.1", onMessage: () => {}, onClose: () => {} });
  const headers = { Connection: "Upgrade", Upgrade: "websocket", "Sec-WebSocket-Key": "dGhlIHNhbXBsZSBub25jZQ==", "Sec-WebSocket-Version": "13" };
  const socket = await new Promise((ok) => request({ host: "127.0.0.1", port: server.port, headers }).on("upgrade", (_res, s) => ok(s)).end());
  const ended = new Promise((ok) => socket.on("close", ok));
  socket.write(clientFrame(JSON.stringify({ t: "hello", token: "t" }), { masked: false }));
  await ended;
  server.close();
});
