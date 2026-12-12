import express from "express";
import mongoose from "mongoose";
import { registry } from "../config/metrics.js";

const PING_TIMEOUT_MS = 2000;

async function databaseIsReady() {
    if (mongoose.connection.readyState !== 1) {
        return false;
    }
    let timer;
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("ping timeout")), PING_TIMEOUT_MS);
    });
    try {
        await Promise.race([mongoose.connection.db.admin().ping(), timeout]);
        return true;
    } catch {
        return false;
    } finally {
        clearTimeout(timer);
    }
}

const router = express.Router();

// Liveness: the process is up. Deliberately independent of the database, so a
// database outage does not restart healthy application containers.
router.get("/healthz", (req, res) => {
    res.status(200).json({ status: "ok" });
});

// Readiness: the instance can serve traffic.
router.get("/readyz", async (req, res) => {
    if (req.app.locals.shuttingDown) {
        return res.status(503).json({ status: "shutting down" });
    }
    if (!(await databaseIsReady())) {
        return res.status(503).json({ status: "database unavailable" });
    }
    return res.status(200).json({ status: "ready" });
});

router.get("/api/version", (req, res) => {
    res.status(200).json({
        version: process.env.APP_VERSION || "dev",
        gitSha: process.env.GIT_SHA || "unknown"
    });
});

// Scraped by Prometheus. Outside /api, so the public reverse proxy does not expose it.
router.get("/metrics", async (req, res) => {
    res.set("Content-Type", registry.contentType);
    res.send(await registry.metrics());
});

export default router;
