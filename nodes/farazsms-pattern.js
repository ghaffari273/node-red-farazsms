/*
 * FarazSMS · IranPayamak — Pattern / OTP node.
 *   pattern -> POST /ws/v1/sms/pattern with attributes (variables)
 *   otp     -> generates a code if none given, sends it via the pattern, returns it in msg.otp
 * Pattern sends are instant (never queued) — ideal for OTP.
 */
"use strict";

const { pick, attachAction } = require("../lib/node-util");

function randomCode(digits) {
  digits = digits || 5;
  let s = "";
  for (let i = 0; i < digits; i++) s += Math.floor(Math.random() * 10);
  return s;
}

module.exports = function (RED) {
  function FarazSmsPattern(n) {
    RED.nodes.createNode(this, n);
    const node = this;
    node.cfg = RED.nodes.getNode(n.account);
    node.mode = n.mode || "pattern"; // pattern | otp
    node.code = n.code || ""; // pattern code
    node.recipient = n.recipient || "";
    node.varName = n.varName || "code";
    node.digits = parseInt(n.digits, 10) || 5;
    node.line = n.line || "";

    attachAction(node, function () { return node.cfg; }, function (msg, cfg) {
      const code = pick(msg.code, node.code);
      if (!code) throw new Error("FarazSMS Pattern: pattern code is required");
      const recipient = pick(msg.recipient, node.recipient, typeof msg.payload === "string" ? msg.payload : undefined);
      if (!recipient) throw new Error("FarazSMS Pattern: recipient is required");
      const mode = pick(msg.mode, node.mode);

      let attributes;
      if (mode === "otp") {
        const varName = pick(msg.varName, node.varName) || "code";
        const otp = pick(msg.otp, randomCode(node.digits));
        attributes = {};
        attributes[varName] = String(otp);
        msg.otp = String(otp); // expose the generated/used code downstream
      } else {
        attributes = pick(msg.attributes, (msg.payload && typeof msg.payload === "object" ? msg.payload : undefined)) || {};
      }

      const body = {
        code: code,
        recipient: recipient,
        attributes: attributes,
        line_number: pick(msg.line, node.line, cfg.line),
        number_format: "english"
      };
      return cfg.call("POST", "/ws/v1/sms/pattern", { body: body });
    });
  }
  RED.nodes.registerType("farazsms-pattern", FarazSmsPattern);
};
