import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { csvCell, csvLine, responseRow } from "../../src/jobs/exportResponses.js";

describe("CSV export helpers", () => {
    it("quotes separators, quotes and line breaks", () => {
        assert.equal(csvCell("a,b"), '"a,b"');
        assert.equal(csvCell('say "hi"'), '"say ""hi"""');
        assert.equal(csvCell("two\nlines"), '"two\nlines"');
    });

    it("joins lists and renders missing values as empty", () => {
        assert.equal(csvCell(["x", "y"]), "x; y");
        assert.equal(csvCell(undefined), "");
        assert.equal(csvLine(["a", null, "c"]), "a,,c\r\n");
    });

    it("neutralises spreadsheet formulas", () => {
        for (const value of ["=1+1", "+1", "-1", "@cmd"]) {
            assert.equal(csvCell(value), `'${value}`);
        }
    });

    it("orders the values by the questions of the form", () => {
        const form = { questions: [{ _id: "a" }, { _id: "b" }] };
        const response = {
            createdAt: new Date("2026-01-02T03:04:05Z"),
            answers: [{ questionId: "b", value: "2" }, { questionId: "a", value: "1" }]
        };
        assert.deepEqual(responseRow(form, response), ["2026-01-02T03:04:05.000Z", "1", "2"]);
    });
});
