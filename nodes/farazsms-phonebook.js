/*
 * FarazSMS · IranPayamak — Phonebook node.
 *   books       -> GET  /ws/v1/phone_book
 *   contacts    -> GET  /ws/v1/phone_book_data
 *   addContact  -> POST /ws/v1/phone_book_data        (body from msg.payload)
 *   bulkUpsert  -> POST /ws/v1/phone_book_data/bulk-upsert
 */
"use strict";

const { pick, attachAction } = require("../lib/node-util");

module.exports = function (RED) {
  function FarazSmsPhonebook(n) {
    RED.nodes.createNode(this, n);
    const node = this;
    node.cfg = RED.nodes.getNode(n.account);
    node.op = n.op || "books";
    node.limit = parseInt(n.limit, 10) || 50;

    attachAction(node, function () { return node.cfg; }, function (msg, cfg) {
      const op = pick(msg.op, node.op);
      if (op === "books") {
        return cfg.call("GET", "/ws/v1/phone_book");
      }
      if (op === "contacts") {
        const params = { page: pick(msg.page, 1), limit: pick(msg.limit, node.limit) };
        const pb = pick(msg.phoneBookId, msg.phone_book_id);
        if (pb) params.phone_book_id = pb;
        return cfg.call("GET", "/ws/v1/phone_book_data", { params: params });
      }
      if (op === "addContact") {
        const body = pick(msg.contact, msg.payload);
        if (!body || typeof body !== "object") throw new Error("FarazSMS Phonebook: contact object required in msg.payload");
        return cfg.call("POST", "/ws/v1/phone_book_data", { body: body });
      }
      if (op === "bulkUpsert") {
        const body = pick(msg.contacts, msg.payload);
        if (!body) throw new Error("FarazSMS Phonebook: contacts payload required");
        return cfg.call("POST", "/ws/v1/phone_book_data/bulk-upsert", { body: body });
      }
      throw new Error("FarazSMS Phonebook: unknown op '" + op + "'");
    });
  }
  RED.nodes.registerType("farazsms-phonebook", FarazSmsPhonebook);
};
