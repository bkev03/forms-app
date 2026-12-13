import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { validateAnswers, MAX_TEXT_LENGTH } from "../../src/utils/validateAnswers.js";

const form = {
    questions: [
        { _id: "text", label: "Name", type: "short_answer", required: true },
        { _id: "one", label: "Rating", type: "single_choice", options: ["A", "B"] },
        { _id: "many", label: "Topics", type: "multiple_choice", options: ["X", "Y"] },
        { _id: "drop", label: "Level", type: "dropdown", options: ["1", "2"] }
    ]
};
const name = { questionId: "text", value: "Ann" };
const check = (...answers) => validateAnswers(form, answers);

describe("validateAnswers", () => {
    it("accepts a complete valid submission", () => {
        const result = check(
            name,
            { questionId: "one", value: "A" },
            { questionId: "many", value: ["X", "Y"] },
            { questionId: "drop", value: "2" }
        );
        assert.equal(result, null);
    });

    it("accepts missing or empty optional answers", () => {
        assert.equal(check(name, { questionId: "one", value: "" }, { questionId: "many", value: [] }), null);
    });

    for (const [title, answers] of [
        ["a missing required answer", []],
        ["an empty required answer", [{ questionId: "text", value: "" }]]
    ]) {
        it(`rejects ${title}`, () => {
            assert.equal(validateAnswers(form, answers).reason, "missing_required");
        });
    }

    for (const [title, answer] of [
        ["an unknown question", { questionId: "nope", value: "x" }],
        ["an option that is not listed", { questionId: "one", value: "Z" }],
        ["a list for a single choice", { questionId: "one", value: ["A"] }],
        ["an unlisted value in a multiple choice", { questionId: "many", value: ["X", "Z"] }],
        ["a repeated multiple choice value", { questionId: "many", value: ["X", "X"] }],
        ["a text instead of a list", { questionId: "many", value: "X" }],
        ["a number as dropdown value", { questionId: "drop", value: 2 }]
    ]) {
        it(`rejects ${title}`, () => {
            assert.equal(check(name, answer).reason, "invalid_answer");
        });
    }

    it("rejects non-text and too long text answers", () => {
        assert.equal(check({ questionId: "text", value: 5 }).reason, "invalid_answer");
        const long = "a".repeat(MAX_TEXT_LENGTH.short_answer + 1);
        assert.equal(check({ questionId: "text", value: long }).reason, "invalid_answer");
    });

    it("rejects the same question answered twice and a non-list body", () => {
        assert.equal(check(name, name).reason, "invalid_answer");
        assert.equal(validateAnswers(form, "oops").reason, "invalid_answer");
    });
});
