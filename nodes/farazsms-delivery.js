/*
 * FarazSMS · IranPayamak — Delivery status node.
 *   list   -> GET /ws/v1/send_request                 (recent send requests)
 *   status -> GET /ws/v1/send_request/{id}            (one request)
 *   items  -> GET /ws/v1/send_request/{id}/items      (per-recipient delivery)
 */
"use strict";

const { pick, attachAction } = require("../lib/node-util");

module.exports = function (RED) {
  function FarazSmsDelivery(n) {
    RED.nodes.createNode(this, n);
    const node = this;
    node.cfg = RED.nodes.getNode(n.account);
    node.mode = n.mode || "status"; // list | status | items
    node.sendRequestId = n.sendRequestId || "";
    node.limit = parseInt(n.limit, 10) || 20;

    attachAction(node, function () { return node.cfg; }, function (msg, cfg) {
      const mode = pick(msg.mode, node.mode);
      if (mode === "list") {
        const params = { page: pick(msg.page, 1), limit: pick(msg.limit, node.limit) };
        return cfg.call("GET", "/ws/v1/send_request", { params: params });
      }
      const id = pick(msg.sendRequestId, msg.send_request_id, node.sendRequestId, typeof msg.payload === "string" || typeof msg.payload === "number" ? msg.payload : undefined);
      if (!id) throw new Error("FarazSMS Delivery: send_request id is required");
      if (mode === "items") {
        const params = { page: pick(msg.page, 1), limit: pick(msg.limit, node.limit) };
        return cfg.call("GET", "/ws/v1/send_request/" + encodeURIComponent(id) + "/items", { params: params });
      }
      return cfg.call("GET", "/ws/v1/send_request/" + encodeURIComponent(id));
    });
  }
  RED.nodes.registerType("farazsms-delivery", FarazSmsDelivery);
};
