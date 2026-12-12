import Response from "../models/Response.js";

export const DAILY_WINDOW_DAYS = 30;
export const RECENT_TEXT_ANSWERS = 5;

const CHOICE_TYPES = new Set(["single_choice", "multiple_choice", "dropdown"]);
const DAY_MS = 24 * 60 * 60 * 1000;

function windowStart(now) {
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    return new Date(today - (DAILY_WINDOW_DAYS - 1) * DAY_MS);
}

// One aggregation over the responses of a form. Only answers to questions that
// still exist are counted, so answers orphaned by form edits are ignored.
export function buildPipeline(form, now) {
    const ids = (predicate) => form.questions.filter(predicate).map((q) => q._id);
    const allIds = ids(() => true);
    const choiceIds = ids((q) => CHOICE_TYPES.has(q.type));
    const textIds = ids((q) => !CHOICE_TYPES.has(q.type));

    const answersTo = (questionIds) => [
        { $unwind: "$answers" },
        { $match: { "answers.questionId": { $in: questionIds }, "answers.value": { $nin: ["", null, []] } } }
    ];

    return [
        { $match: { formId: form._id } },
        {
            $facet: {
                total: [{ $count: "count" }],
                daily: [
                    { $match: { createdAt: { $gte: windowStart(now) } } },
                    { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } }
                ],
                answered: [
                    ...answersTo(allIds),
                    { $group: { _id: "$answers.questionId", count: { $sum: 1 } } }
                ],
                options: [
                    ...answersTo(choiceIds),
                    // Multiple choice values are arrays; single values pass through unchanged.
                    { $unwind: "$answers.value" },
                    { $group: { _id: { questionId: "$answers.questionId", option: "$answers.value" }, count: { $sum: 1 } } }
                ],
                recent: [
                    ...answersTo(textIds),
                    {
                        $group: {
                            _id: "$answers.questionId",
                            values: { $topN: { n: RECENT_TEXT_ANSWERS, sortBy: { createdAt: -1 }, output: "$answers.value" } }
                        }
                    }
                ]
            }
        }
    ];
}

// Pure function: turns the raw aggregation result into the API response.
export function assembleStats(form, raw, now) {
    const total = raw.total[0]?.count ?? 0;
    const share = (part, whole) => (whole === 0 ? 0 : part / whole);

    const perDay = new Map(raw.daily.map((d) => [d._id, d.count]));
    const start = windowStart(now);
    const daily = Array.from({ length: DAILY_WINDOW_DAYS }, (_, i) => {
        const date = new Date(start.getTime() + i * DAY_MS).toISOString().slice(0, 10);
        return { date, count: perDay.get(date) ?? 0 };
    });

    const answered = new Map(raw.answered.map((a) => [String(a._id), a.count]));
    const optionCounts = new Map(raw.options.map((o) => [`${o._id.questionId}:${o._id.option}`, o.count]));
    const recent = new Map(raw.recent.map((r) => [String(r._id), r.values]));

    const questions = form.questions.map((question) => {
        const id = String(question._id);
        const count = answered.get(id) ?? 0;
        const stats = {
            questionId: id,
            label: question.label,
            type: question.type,
            answered: count,
            answerRate: share(count, total)
        };

        if (CHOICE_TYPES.has(question.type)) {
            // Listing the current options also drops values of removed options.
            stats.options = question.options.map((option) => {
                const chosen = optionCounts.get(`${id}:${option}`) ?? 0;
                return { option, count: chosen, share: share(chosen, count) };
            });
        } else {
            stats.recent = recent.get(id) ?? [];
        }
        return stats;
    });

    return {
        form: { _id: String(form._id), title: form.title },
        totalResponses: total,
        daily,
        questions
    };
}

export async function getStatsForForm(form, now = new Date()) {
    const [raw] = await Response.aggregate(buildPipeline(form, now));
    return assembleStats(form, raw, now);
}
