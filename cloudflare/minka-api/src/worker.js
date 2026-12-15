// The HTTP worker also runs in Node tests. Only this entry needs workerd.
import { DurableObject } from "cloudflare:workers";
export { default } from "./index.js";

// One stream for the shared GE + Philips log. D1 remains authoritative.
// A socket can only hear "changed". It can neither read nor write entries.
export class BolusLive extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS tickets (key TEXT PRIMARY KEY, origin TEXT, expires INTEGER)");
  }

  ticket(origin) {
    const key = crypto.randomUUID();
    const now = Date.now();
    this.sql.exec("DELETE FROM tickets WHERE expires <= ?", now);
    this.sql.exec("INSERT INTO tickets VALUES (?, ?, ?)", key, origin, now + 30000);
    return key;
  }

  fetch(request) {
    const key = request.headers.get("sec-websocket-protocol");
    const origin = request.headers.get("origin");
    if (!key || !origin || !this.sql.exec(
      "DELETE FROM tickets WHERE key = ? AND origin = ? AND expires > ? RETURNING key",
      key, origin, Date.now()
    ).toArray().length) return new Response(null, { status: 403 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client, headers: { "sec-websocket-protocol": key } });
  }

  changed() {
    for (const socket of this.ctx.getWebSockets()) {
      try { socket.send("changed"); } catch { /* disconnected during delivery */ }
    }
  }

  webSocketMessage(socket) { socket.close(1008, "Receive only"); }
  webSocketClose(socket, code, reason) { socket.close(code, reason); }
  webSocketError(socket) { socket.close(1011); }
}
