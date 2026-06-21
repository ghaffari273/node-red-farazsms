/*
 * FarazSMS · IranPayamak — shared Node-RED node behavior.
 * Wires an action node: coloured status, payload out, and error reporting
 * (errors are raised with node.error so a Catch node can handle them).
 */
"use strict";

/* Parse "0912...,0913..." | ["0912...", ...] | "0912..." into a clean array. */
function toList(v) {
  if (v == null || v === "") return [];
  if (Array.isArray(v)) return v.map(String).map((s) => s.trim()).filter(Boolean);
  return String(v)
    .split(/[\s,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/* First defined value among arguments. */
function pick() {
  for (let i = 0; i < arguments.length; i++) {
    if (arguments[i] !== undefined && arguments[i] !== null && arguments[i] !== "") return arguments[i];
  }
  return undefined;
}

/*
 * handler(msg, cfg) -> Promise<body>. The resolved body becomes msg.payload.
 * On failure msg.error is set and node.error(err, msg) fires (Catch-able).
 */
function attachAction(node, getCfg, handler) {
  node.on("input", function (msg, send, done) {
    send = send || function () { node.send.apply(node, arguments); };
    done = done || function (e) { if (e) node.error(e, msg); };
    const cfg = getCfg();
    if (!cfg) {
      node.status({ fill: "red", shape: "ring", text: "no account" });
      return done(new Error("FarazSMS: no account configured on this node"));
    }
    node.status({ fill: "blue", shape: "dot", text: "working…" });
    Promise.resolve()
      .then(function () { return handler(msg, cfg); })
      .then(function (body) {
        msg.payload = body;
        const s = (body && body.status) || "ok";
        node.status({ fill: "green", shape: "dot", text: String(s) });
        send(msg);
        done();
      })
      .catch(function (err) {
        node.status({ fill: "red", shape: "ring", text: (err && err.message) || "error" });
        msg.error = {
          message: err && err.message,
          statusCode: err && err.statusCode,
          body: err && err.body
        };
        done(err);
      });
  });
  node.on("close", function () { node.status({}); });
}

module.exports = { toList, pick, attachAction };
