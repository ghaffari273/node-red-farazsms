/*
 * FarazSMS · IranPayamak — Inbound node.
 * GET /ws/v1/inbox — fetch received messages.
 *   - On input: emits one message with the inbox page in msg.payload.
 *   - Optional polling: every N seconds, emits each NEW inbound message
 *     separately (de-duplicated by id) so you can react to replies/keywords.
 */
"use strict";

const { pick, attachAction } = require("../lib/node-util");

function extractMessages(body) {
  if (!body) return [];
  if (Array.isArray(body)) return body;
  if (Array.isArray(body.data)) return body.data;
  if (body.data && Array.isArray(body.data.data)) return body.data.data;
  if (Array.isArray(body.items)) return body.items;
  return [];
}

module.exports = function (RED) {
  function FarazSmsInbound(n) {
    RED.nodes.createNode(this, n);
    const node = this;
    node.cfg = RED.nodes.getNode(n.account);
    node.limit = parseInt(n.limit, 10) || 50;
    node.interval = parseInt(n.interval, 10) || 0; // seconds, 0 = manual (input only)
    node.seen = new Set();
    node.timer = null;

    // Manual fetch on input -> one message with the whole page.
    attachAction(node, function () { return node.cfg; }, function (msg, cfg) {
      const params = { page: pick(msg.page, 1), limit: pick(msg.limit, node.limit) };
      return cfg.call("GET", "/ws/v1/inbox", { params: params });
    });

    // Polling -> one Node-RED message per NEW inbound SMS.
    function poll() {
      if (!node.cfg) {
        node.status({ fill: "red", shape: "ring", text: "no account" });
        return;
      }
      node.cfg
        .call("GET", "/ws/v1/inbox", { params: { page: 1, limit: node.limit } })
        .then(function (body) {
          const list = extractMessages(body);
          let fresh = 0;
          for (let i = list.length - 1; i >= 0; i--) {
            const m = list[i];
            const id = String(m && (m.id != null ? m.id : JSON.stringify(m)));
            if (node.seen.has(id)) continue;
            node.seen.add(id);
            fresh++;
            node.send({ payload: m, inbound: true });
          }
          if (node.seen.size > 5000) node.seen = new Set(); // bounded memory
          node.status({ fill: "green", shape: "dot", text: fresh ? fresh + " new" : "idle" });
        })
        .catch(function (err) {
          node.status({ fill: "red", shape: "ring", text: (err && err.message) || "error" });
          node.error(err);
        });
    }

    if (node.interval > 0) {
      // prime "seen" with the current inbox so we only emit genuinely new ones
      if (node.cfg) {
        node.cfg
          .call("GET", "/ws/v1/inbox", { params: { page: 1, limit: node.limit } })
          .then(function (body) {
            extractMessages(body).forEach(function (m) {
              node.seen.add(String(m && (m.id != null ? m.id : JSON.stringify(m))));
            });
            node.status({ fill: "grey", shape: "ring", text: "polling " + node.interval + "s" });
          })
          .catch(function () {});
      }
      node.timer = setInterval(poll, node.interval * 1000);
    }

    node.on("close", function () {
      if (node.timer) clearInterval(node.timer);
      node.timer = null;
      node.status({});
    });
  }
  RED.nodes.registerType("farazsms-inbound", FarazSmsInbound);
};
