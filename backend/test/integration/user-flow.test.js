// The main user flow from end to end: an editor publishes a form, a filler
// answers it, the editor analyses and exports the results.
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestApp, answersFor } from "../helpers/testApp.js";

describe("user flow: publish, fill, analyse, export", () => {
    let t, processNextJob;

    before(async () => {
        t = await startTestApp();
        ({ processNextJob } = await import("../../src/jobs/processNextJob.js"));
    });
    after(() => t.stop());

    it("works from sign-up to the downloaded CSV", async () => {
        const editor = await t.signup("editor1", "editor");
        const filler = await t.signup("filler1", "filler");

        // The editor creates a draft and publishes it.
        const form = await t.createForm(editor, { title: "Feedback", isOpen: false });
        await t.request("PATCH", `/api/forms/${form._id}/status`, { token: editor.token });

        // The filler finds it on the public list and submits.
        const list = await t.request("GET", "/api/forms");
        assert.ok(list.body.data.some((f) => f._id === form._id));
        const submitted = await t.request("POST", "/api/responses", {
            token: filler.token,
            body: { formId: form._id, answers: answersFor(form, "Árvíztűrő, \"tükör\"") }
        });
        assert.equal(submitted.status, 201);
        const mine = await t.request("GET", "/api/responses/my-responses", { token: filler.token });
        assert.equal(mine.body.data.length, 1);

        // The editor sees the statistics and requests an export.
        const stats = await t.request("GET", `/api/forms/${form._id}/stats`, { token: editor.token });
        assert.equal(stats.body.totalResponses, 1);
        const requested = await t.request("POST", `/api/forms/${form._id}/exports`, { token: editor.token });
        assert.equal(requested.status, 202);
        const path = `/api/exports/${requested.body.jobId}`;
        assert.equal((await t.request("GET", `${path}/download`, { token: editor.token })).status, 409);

        // One worker cycle processes the job.
        assert.equal(await processNextJob("test-worker", { leaseMs: 30000 }), true);
        const done = await t.request("GET", path, { token: editor.token });
        assert.deepEqual([done.body.status, done.body.rows], ["done", 1]);

        const file = await t.request("GET", `${path}/download`, { token: editor.token });
        assert.equal(file.status, 200);
        assert.match(file.headers.get("content-disposition"), /attachment/);
        assert.match(file.text, /Submitted at,Name,Rating/);
        assert.match(file.text, /"Árvíztűrő, ""tükör""",Good/);
    });
});
