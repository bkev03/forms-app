import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestApp, answersFor } from "../helpers/testApp.js";

describe("forms, responses and operational endpoints", () => {
    let t, editor, filler;

    before(async () => {
        t = await startTestApp();
        editor = await t.signup("editor1", "editor");
        filler = await t.signup("filler1", "filler");
    });
    after(() => t.stop());

    const submit = (form, user, answers = answersFor(form)) =>
        t.request("POST", "/api/responses", { token: user.token, body: { formId: form._id, answers } });

    it("hides a draft until it is published", async () => {
        const draft = await t.createForm(editor, { isOpen: false });
        assert.equal((await t.request("GET", `/api/forms/${draft._id}`)).status, 404);
        assert.equal((await t.request("GET", `/api/forms/${draft._id}`, { token: editor.token })).status, 200);
        assert.equal((await submit(draft, filler)).status, 403);

        await t.request("PATCH", `/api/forms/${draft._id}/status`, { token: editor.token });
        assert.equal((await t.request("GET", `/api/forms/${draft._id}`)).status, 200);
    });

    it("accepts one response per user and rejects the second", async () => {
        const form = await t.createForm(editor);
        assert.equal((await submit(form, filler)).status, 201);
        assert.equal((await submit(form, filler)).status, 409);
    });

    it("stores only one response when submissions race", async () => {
        const form = await t.createForm(editor);
        const results = await Promise.all(Array.from({ length: 8 }, () => submit(form, filler)));
        assert.equal(results.filter((r) => r.status === 201).length, 1);
        assert.equal(results.filter((r) => r.status === 409).length, 7);
    });

    it("rejects missing required answers and unlisted options", async () => {
        const form = await t.createForm(editor);
        assert.equal((await submit(form, filler, [])).status, 400);
        assert.equal((await submit(form, filler, answersFor(form, "Ann", "Meh"))).status, 400);
    });

    it("deletes the responses together with the form", async () => {
        const form = await t.createForm(editor);
        const { body: response } = await submit(form, filler);
        await t.request("DELETE", `/api/forms/${form._id}`, { token: editor.token });
        assert.equal((await t.request("GET", `/api/responses/${response._id}`, { token: filler.token })).status, 404);
    });

    it("computes statistics from the stored responses", async () => {
        const form = await t.createForm(editor);
        await submit(form, filler, answersFor(form, "Ann", "Bad"));
        const { status, body } = await t.request("GET", `/api/forms/${form._id}/stats`, { token: editor.token });
        assert.equal(status, 200);
        assert.equal(body.totalResponses, 1);
        assert.deepEqual(body.questions[1].options.map((o) => o.count), [0, 1]);
        assert.deepEqual(body.questions[0].recent, ["Ann"]);
    });

    it("serves health, readiness, version and metrics", async () => {
        assert.equal((await t.request("GET", "/healthz")).status, 200);
        assert.equal((await t.request("GET", "/readyz")).status, 200);
        assert.ok((await t.request("GET", "/api/version")).body.version);
        const metrics = await t.request("GET", "/metrics");
        assert.match(metrics.text, /http_requests_total\{method="POST",route="\/api\/responses",status_code="409"\}/);
    });
});
