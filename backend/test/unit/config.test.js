import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadConfig, loadWorkerConfig } from "../../src/config/env.js";

const valid = { MONGODB_URL: "mongodb://localhost/x", JWT_SECRET: "s".repeat(32) };

describe("loadConfig", () => {
    it("accepts a valid environment and defaults the port", () => {
        assert.deepEqual(loadConfig(valid), { port: 5001, mongoUrl: valid.MONGODB_URL });
    });

    it("reports every problem at once, without printing the secret", () => {
        assert.throws(
            () => loadConfig({ JWT_SECRET: "short-secret", PORT: "abc", LOG_LEVEL: "loud" }),
            ({ message }) => ["MONGODB_URL", "JWT_SECRET", "PORT", "LOG_LEVEL"].every((n) => message.includes(n)) &&
                !message.includes("short-secret")
        );
    });
});

describe("loadWorkerConfig", () => {
    it("needs no JWT secret and has defaults", () => {
        const config = loadWorkerConfig({ MONGODB_URL: valid.MONGODB_URL });
        assert.deepEqual(config, { port: 9100, pollMs: 2000, leaseMs: 30000, delayMs: 0 });
    });

    it("rejects out-of-range values", () => {
        assert.throws(() => loadWorkerConfig({ ...valid, WORKER_LEASE_MS: "10" }), /WORKER_LEASE_MS/);
    });
});
