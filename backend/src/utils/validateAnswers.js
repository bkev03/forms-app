export const MAX_TEXT_LENGTH = { short_answer: 500, long_answer: 5000 };

function isEmpty(value) {
    return value === undefined || value === null || value === "" ||
        (Array.isArray(value) && value.length === 0);
}

// Returns a problem description for one non-empty answer value, or null.
function checkValue(question, value) {
    const { type, label, options } = question;

    if (type === "multiple_choice") {
        const valid = Array.isArray(value) &&
            value.every((item) => options.includes(item)) &&
            new Set(value).size === value.length;
        return valid ? null : `Question "${label}" accepts only its listed options.`;
    }

    if (type === "single_choice" || type === "dropdown") {
        return typeof value === "string" && options.includes(value)
            ? null
            : `Question "${label}" accepts exactly one of its listed options.`;
    }

    if (typeof value !== "string") {
        return `Question "${label}" expects a text answer.`;
    }
    const max = MAX_TEXT_LENGTH[type];
    return value.length <= max ? null : `The answer to "${label}" is longer than ${max} characters.`;
}

// Checks submitted answers against the form definition. Pure function: returns
// null when they are acceptable, otherwise { reason, error }.
export function validateAnswers(form, answers = []) {
    const invalid = (error) => ({ reason: "invalid_answer", error });

    if (!Array.isArray(answers)) {
        return invalid("Answers must be a list.");
    }

    const questions = new Map(form.questions.map((q) => [String(q._id), q]));
    const answered = new Map();

    for (const answer of answers) {
        const id = answer?.questionId;
        if (typeof id !== "string" || !questions.has(id)) {
            return invalid("An answer refers to a question that is not part of this form.");
        }
        if (answered.has(id)) {
            return invalid("A question is answered more than once.");
        }
        answered.set(id, answer.value);
    }

    for (const [id, question] of questions) {
        const value = answered.get(id);
        if (isEmpty(value)) {
            if (question.required) {
                return { reason: "missing_required", error: `Required question "${question.label}" is not answered.` };
            }
            continue;
        }
        const problem = checkValue(question, value);
        if (problem) {
            return invalid(problem);
        }
    }

    return null;
}
