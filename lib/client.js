/*
 * FarazSMS · IranPayamak — shared HTTP client for the Node-RED nodes.
 * https://farazsms.com  ·  https://iranpayamak.com
 *
 * Zero-dependency (Node built-in https). Provides:
 *   - request()      : one authenticated call to the FarazSMS REST API
 *   - withRetry()    : automatic retry with exponential backoff on 429/5xx/network errors
 *   - Limiter        : a serial rate-limiter (min interval between calls)
 */
"use strict";

const https = require("https");
const { URL } = require("url");

const BASE = "https://api.iranpayamak.com";
const DEFAULT_LINE = "90008361";

/* One authenticated request. Resolves {statusCode, body}, rejects Error with .statusCode/.body. */
function request(apiKey, method, path, opts) {
  opts = opts || {};
  return new Promise((resolve, reject) => {
    let url;
    try {
      url = new URL((opts.base || BASE) + path);
    } catch (e) {
      return reject(e);
    }
    if (opts.params) {
      for (const k of Object.keys(opts.params)) {
        const v = opts.params[k];
        if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);
      }
    }
    const data = opts.body ? JSON.stringify(opts.body) : null;
    const headers = {
      "Api-Key": apiKey || "",
      Accept: "application/json"
    };
    if (data) {
      headers["Content-Type"] = "application/json";
      headers["Content-Length"] = Buffer.byteLength(data);
    }
    const req = https.request(url, { method: method, headers: headers }, (res) => {
      let raw = "";
      res.on("data", (d) => (raw += d));
      res.on("end", () => {
        let parsed;
        try {
          parsed = raw ? JSON.parse(raw) : {};
        } catch (e) {
          parsed = { raw: raw };
        }
        const ok = res.statusCode >= 200 && res.statusCode < 300 && parsed && parsed.status !== "error";
        if (ok) {
          resolve({ statusCode: res.statusCode, body: parsed });
        } else {
          const msg = (parsed && (parsed.message || parsed.error)) || ("HTTP " + res.statusCode);
          const err = new Error(msg);
          err.statusCode = res.statusCode;
          err.body = parsed;
          reject(err);
        }
      });
    });
    req.on("error", reject);
    if (data) req.write(data);
    req.end();
  });
}

/* Retry retriable failures (429, 5xx, network) with exponential backoff. */
async function withRetry(fn, options) {
  const retries = options && options.retries != null ? options.retries : 2;
  const backoff = options && options.backoff != null ? options.backoff : 600;
  let attempt = 0;
  for (;;) {
    try {
      return await fn();
    } catch (e) {
      const code = e && e.statusCode;
      const retriable = !code || code === 429 || code >= 500;
      if (attempt >= retries || !retriable) throw e;
      const wait = backoff * Math.pow(2, attempt);
      await new Promise((r) => setTimeout(r, wait));
      attempt++;
    }
  }
}

/* Serial limiter: guarantees at least `minIntervalMs` between consecutive calls. */
class Limiter {
  constructor(minIntervalMs) {
    this.min = minIntervalMs || 0;
    this.last = 0;
    this.chain = Promise.resolve();
  }
  schedule(fn) {
    const run = this.chain.then(async () => {
      if (this.min > 0) {
        const wait = Math.max(0, this.last + this.min - Date.now());
        if (wait) await new Promise((r) => setTimeout(r, wait));
        this.last = Date.now();
      }
      return fn();
    });
    // keep the chain alive even if this call rejects
    this.chain = run.then(() => {}, () => {});
    return run;
  }
}

module.exports = { request, withRetry, Limiter, BASE, DEFAULT_LINE };
