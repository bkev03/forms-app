import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { handleError } from "../../src/utils/handleError.js";

function fakeResponse() {
    const res = {
        logged: [],
        log: { error: (entry) => res.logged.push(entry) },
        status(code) {
            res.statusCode = code;
            return res;
        },
        json(body) {
            res.body = body;
            return res;
        }
    };
    return res;
}
const handle = (error) => handleError(error, fakeResponse(), "test");

describe("handleError", () => {
    it("maps a CastError to 400", () => {
        assert.equal(handle({ name: "CastError" }).statusCode, 400);
    });

    it("joins validation messages", () => {
        const res = handle({ name: "ValidationError", errors: { a: { message: "A." }, b: { message: "B." } } });
        assert.equal(res.statusCode, 400);
        assert.equal(res.body.error, "A.; B.");
    });

    it("maps a duplicate key to 409", () => {
        assert.equal(handle({ code: 11000 }).statusCode, 409);
    });

    it("hides unexpected errors and logs them", () => {
        const res = handle(new Error("secret detail"));
        assert.equal(res.statusCode, 500);
        assert.equal(res.body.error, "Internal server error.");
        assert.equal(res.logged.length, 1);
    });
});
