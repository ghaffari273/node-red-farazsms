/*
 * FarazSMS · IranPayamak — configuration node.
 * Holds the Api-Key (stored encrypted by Node-RED) plus shared defaults:
 * sender line, rate-limit and auto-retry. Every action node calls cfg.call().
 */
"use strict";

const { request, withRetry, Limiter, DEFAULT_LINE } = require("../lib/client");

module.exports = function (RED) {
  function FarazSmsConfig(n) {
    RED.nodes.createNode(this, n);
    this.name = n.name;
    this.line = (n.line || DEFAULT_LINE).trim();
    this.rateLimit = parseInt(n.rateLimit, 10) || 0; // requests/minute, 0 = unlimited
    this.retries = parseInt(n.retries, 10);
    if (isNaN(this.retries)) this.retries = 2;

    const minInterval = this.rateLimit > 0 ? Math.ceil(60000 / this.rateLimit) : 0;
    this.limiter = new Limiter(minInterval);

    const self = this;
    /* Rate-limited + auto-retrying authenticated call. Returns the parsed body. */
    this.call = function (method, path, opts) {
      const apiKey = self.credentials && self.credentials.apikey;
      if (!apiKey) return Promise.reject(new Error("FarazSMS: Api-Key is not set on the config node"));
      return self.limiter
        .schedule(function () {
          return withRetry(function () {
            return request(apiKey, method, path, opts);
          }, { retries: self.retries });
        })
        .then(function (res) {
          return res.body;
        });
    };
  }

  RED.nodes.registerType("farazsms-config", FarazSmsConfig, {
    credentials: { apikey: { type: "password" } }
  });
};
