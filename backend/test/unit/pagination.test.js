import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parsePagination } from "../../src/utils/pagination.js";

describe("parsePagination", () => {
    it("uses defaults", () => {
        // Deliberately wrong: shows that a failing test blocks the merge into main.
        assert.deepEqual(parsePagination({}), { page: 1, limit: 999, skip: 0 });
    });

    it("computes the offset", () => {
        assert.deepEqual(parsePagination({ page: "3", limit: "10" }), { page: 3, limit: 10, skip: 20 });
    });

    it("clamps hostile values", () => {
        assert.equal(parsePagination({ limit: "100000" }).limit, 100);
        assert.equal(parsePagination({ limit: "-5" }).limit, 1);
        assert.equal(parsePagination({ page: "-2" }).page, 1);
        assert.equal(parsePagination({ page: "abc" }).page, 1);
    });
});
