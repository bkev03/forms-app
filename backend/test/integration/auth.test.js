import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { startTestApp, PASSWORD } from "../helpers/testApp.js";

describe("authentication and authorization", () => {
    let t, editor, otherEditor, filler, form;

    before(async () => {
        t = await startTestApp();
        editor = await t.signup("editor1", "editor");
        otherEditor = await t.signup("editor2", "editor");
        filler = await t.signup("filler1", "filler");
        form = await t.createForm(editor);
    });
    after(() => t.stop());

    it("logs in with the right password only", async () => {
        const login = (password) => t.request("POST", "/api/users/login", { body: { email: editor.email, password } });
        assert.equal((await login(PASSWORD)).status, 200);
        assert.equal((await login("Wr0ng!Passw0rd")).status, 400);
    });

    it("returns the profile without the password hash", async () => {
        const res = await t.request("GET", "/api/users/profile", { token: editor.token });
        assert.equal(res.status, 200);
        assert.equal(res.body.password, undefined);
    });

    it("rejects missing, forged and expired tokens", async () => {
        const expired = jwt.sign({ _id: editor.id }, process.env.JWT_SECRET, { expiresIn: -10 });
        const forged = jwt.sign({ _id: editor.id }, "another-secret-another-secret-123");
        for (const token of [undefined, "garbage", forged, expired]) {
            assert.equal((await t.request("GET", "/api/users/profile", { token })).status, 401);
        }
    });

    it("does not let a filler use editor endpoints", async () => {
        const create = await t.request("POST", "/api/forms", { token: filler.token, body: { title: "x" } });
        assert.equal(create.status, 403);
        assert.equal((await t.request("GET", `/api/forms/${form._id}/stats`, { token: filler.token })).status, 403);
    });

    it("does not let an editor touch someone else's form", async () => {
        const token = otherEditor.token;
        const attempts = [
            ["PUT", `/api/forms/${form._id}`, { title: "taken over" }],
            ["PATCH", `/api/forms/${form._id}/status`],
            ["DELETE", `/api/forms/${form._id}`],
            ["GET", `/api/responses/form/${form._id}`],
            ["GET", `/api/forms/${form._id}/stats`],
            ["POST", `/api/forms/${form._id}/exports`]
        ];
        for (const [method, path, body] of attempts) {
            assert.equal((await t.request(method, path, { token, body })).status, 403, `${method} ${path}`);
        }
    });

    it("answers malformed JSON and unknown routes with JSON errors", async () => {
        const bad = await t.request("POST", "/api/users/login", { rawBody: "{bad" });
        assert.equal(bad.status, 400);
        assert.ok(bad.body.error);
        const unknown = await t.request("GET", "/api/nope");
        assert.equal(unknown.status, 404);
        assert.ok(unknown.body.error);
    });
});
