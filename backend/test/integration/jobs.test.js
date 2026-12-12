import { describe, it, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { startTestApp } from "../helpers/testApp.js";

const LEASE_MS = 30000;

describe("export job queue", () => {
    let t, editor, Job, queue, processNextJob;

    before(async () => {
        t = await startTestApp();
        editor = await t.signup("editor1", "editor");
        Job = (await import("../../src/models/Job.js")).default;
        queue = await import("../../src/services/jobService.js");
        ({ processNextJob } = await import("../../src/jobs/processNextJob.js"));
    });
    after(() => t.stop());
    beforeEach(() => Job.deleteMany({}));

    const enqueue = (formId = new mongoose.Types.ObjectId()) =>
        queue.enqueue({ type: "export_responses", formId, requestedBy: editor.id });
    const run = () => processNextJob("test-worker", { leaseMs: LEASE_MS });

    it("lets only one of two workers claim a job", async () => {
        await enqueue();
        const claims = await Promise.all([
            queue.claimNext("a", { leaseMs: LEASE_MS }),
            queue.claimNext("b", { leaseMs: LEASE_MS })
        ]);
        assert.equal(claims.filter(Boolean).length, 1);
    });

    it("allows only one active export per form", async () => {
        const form = await t.createForm(editor);
        const request = () => t.request("POST", `/api/forms/${form._id}/exports`, { token: editor.token });
        const first = await request();
        assert.equal(first.status, 202);
        const second = await request();
        assert.equal(second.status, 409);
        assert.equal(second.body.jobId, first.body.jobId);
    });

    it("retries a failing job and gives up after the last attempt", async () => {
        const { _id } = await enqueue(); // the form does not exist
        await run();
        let job = await Job.findById(_id);
        assert.deepEqual([job.status, job.attempts], ["pending", 1]);

        await run();
        await run();
        job = await Job.findById(_id);
        assert.deepEqual([job.status, job.attempts], ["failed", 3]);
        assert.equal(job.error, "The form no longer exists.");
        assert.equal(await run(), false);
    });

    it("takes over a job whose worker disappeared", async () => {
        const { _id } = await enqueue();
        await queue.claimNext("dead-worker", { leaseMs: LEASE_MS });
        assert.equal(await queue.claimNext("other", { leaseMs: LEASE_MS }), null);

        await Job.updateOne({ _id }, { $set: { lockedAt: new Date(Date.now() - 2 * LEASE_MS) } });
        const taken = await queue.claimNext("other", { leaseMs: LEASE_MS });
        assert.deepEqual([taken.lockedBy, taken.attempts], ["other", 2]);
        // The old worker can no longer change the job.
        assert.equal(await queue.complete(taken, "dead-worker", { filename: "x", csv: "", rows: 0 }), false);
    });

    it("does not count an attempt interrupted by shutdown", async () => {
        const { _id } = await enqueue();
        const job = await queue.claimNext("a", { leaseMs: LEASE_MS });
        await queue.release(job, "a");
        const released = await Job.findById(_id);
        assert.deepEqual([released.status, released.attempts], ["pending", 0]);
    });

    it("reports the queue length", async () => {
        await enqueue();
        const stats = await queue.queueStats();
        assert.equal(stats.pending, 1);
        assert.ok(stats.oldestAgeSeconds >= 0);
    });
});
