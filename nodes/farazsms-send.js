/*
 * FarazSMS · IranPayamak — Send node.
 * Bulk / simple text SMS and variable (keyword) SMS, with optional scheduling.
 *   simple  -> POST /ws/v1/sms/simple
 *   variable-> POST /ws/v1/sms/keywords
 */
"use strict";

const { toList, pick, attachAction } = require("../lib/node-util");

module.exports = function (RED) {
  function FarazSmsSend(n) {
    RED.nodes.createNode(this, n);
    const node = this;
    node.cfg = RED.nodes.getNode(n.account);
    node.mode = n.mode || "simple"; // simple | variable
    node.text = n.text || "";
    node.recipients = n.recipients || "";
    node.line = n.line || "";
    node.schedule = n.schedule || "";

    attachAction(node, function () { return node.cfg; }, function (msg, cfg) {
      const text = pick(msg.text, node.text, typeof msg.payload === "string" ? msg.payload : undefined);
      if (!text) throw new Error("FarazSMS Send: message text is empty");
      const recipients = toList(pick(msg.recipients, node.recipients));
      if (!recipients.length) throw new Error("FarazSMS Send: no recipients");
      const mode = pick(msg.mode, node.mode);
      const path = mode === "variable" ? "/ws/v1/sms/keywords" : "/ws/v1/sms/simple";
      const body = {
        text: text,
        recipients: recipients,
        line_number: pick(msg.line, node.line, cfg.line),
        number_format: "english"
      };
      const schedule = pick(msg.schedule, node.schedule);
      if (schedule) body.schedule = schedule;
      return cfg.call("POST", path, { body: body });
    });
  }
  RED.nodes.registerType("farazsms-send", FarazSmsSend);
};
