import { WebSocket } from "websocket";
import { Buffer } from "buffer";

const parse = (m) => {
  try { return JSON.parse(typeof m === "string" ? m : Buffer.from(m).toString("utf8")); } catch { return undefined; }
};

/** Opens the helper's socket and says hello with the token: {next, send, close}; next() is null once it closes. */
export async function openLink({ port, token }) {
  const ws = await WebSocket.connect(`ws://127.0.0.1:${port}/`);
  await ws.write(JSON.stringify({ t: "hello", token }));
  let closed = false;
  return {
    async next() {
      while (!closed) {
        const m = await ws.read().catch(() => null);
        if (m === null) return null;
        const event = parse(m);
        if (event !== undefined) return event;
      }
      return null;
    },
    send: (msg) => ws.write(JSON.stringify(msg)).catch(() => {}),
    close() {
      closed = true;
      ws.close().catch(() => {});
    },
  };
}
