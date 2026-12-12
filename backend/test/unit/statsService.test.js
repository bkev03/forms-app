import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { assembleStats, buildPipeline, DAILY_WINDOW_DAYS } from "../../src/services/statsService.js";

const form = {
    _id: "f1",
    title: "Survey",
    questions: [
        { _id: "q1", label: "Rating", type: "single_choice", options: ["Good", "Bad"] },
        { _id: "q2", label: "Comment", type: "long_answer" }
    ]
};
const now = new Date("2026-03-10T15:00:00Z");
const empty = { total: [], daily: [], answered: [], options: [], recent: [] };

describe("assembleStats", () => {
    it("handles a form without responses", () => {
        const stats = assembleStats(form, empty, now);
        assert.equal(stats.totalResponses, 0);
        assert.equal(stats.questions[0].answerRate, 0);
        assert.deepEqual(stats.questions[0].options.map((o) => o.count), [0, 0]);
        assert.deepEqual(stats.questions[1].recent, []);
    });

    it("computes rates and ignores removed options", () => {
        const stats = assembleStats(form, {
            total: [{ count: 4 }],
            daily: [{ _id: "2026-03-10", count: 4 }],
            answered: [{ _id: "q1", count: 3 }],
            options: [
                { _id: { questionId: "q1", option: "Good" }, count: 2 },
                { _id: { questionId: "q1", option: "Removed" }, count: 1 }
            ],
            recent: [{ _id: "q2", values: ["ok"] }]
        }, now);

        assert.equal(stats.questions[0].answerRate, 0.75);
        assert.deepEqual(stats.questions[0].options, [
            { option: "Good", count: 2, share: 2 / 3 },
            { option: "Bad", count: 0, share: 0 }
        ]);
        assert.deepEqual(stats.questions[1].recent, ["ok"]);
    });

    it("returns every day of the window, ending today", () => {
        const { daily } = assembleStats(form, { ...empty, daily: [{ _id: "2026-03-09", count: 2 }] }, now);
        assert.equal(daily.length, DAILY_WINDOW_DAYS);
        assert.deepEqual(daily.at(-1), { date: "2026-03-10", count: 0 });
        assert.deepEqual(daily.at(-2), { date: "2026-03-09", count: 2 });
    });

    it("restricts the pipeline to the form", () => {
        assert.deepEqual(buildPipeline(form, now)[0], { $match: { formId: "f1" } });
    });
});
