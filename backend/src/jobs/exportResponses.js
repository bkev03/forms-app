import { setTimeout as sleep } from "node:timers/promises";
import Form from "../models/Form.js";
import Response from "../models/Response.js";

export const BATCH_SIZE = 500;
// A MongoDB document is limited to 16 MB and the file is stored in the job.
const MAX_CSV_BYTES = 15 * 1024 * 1024;

// A problem the user can be told about.
export class ExportError extends Error {}

export function csvCell(value) {
    let text = Array.isArray(value) ? value.join("; ") : String(value ?? "");
    // Answers are untrusted: stop spreadsheets from running them as formulas.
    if (/^[=+\-@\t\r]/.test(text)) {
        text = `'${text}`;
    }
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export const csvLine = (cells) => `${cells.map(csvCell).join(",")}\r\n`;

export function responseRow(form, response) {
    const answers = new Map(response.answers.map((a) => [String(a.questionId), a.value]));
    return [response.createdAt.toISOString(), ...form.questions.map((q) => answers.get(String(q._id)))];
}

// Reads the responses with a cursor and builds the CSV in batches.
export async function exportResponses(job, { onProgress, signal, delayMs = 0 }) {
    const form = await Form.findById(job.formId);
    if (!form) {
        throw new ExportError("The form no longer exists.");
    }
    const total = await Response.countDocuments({ formId: form._id });

    // The byte order mark makes spreadsheet programs read the file as UTF-8.
    const chunks = ["\uFEFF", csvLine(["Submitted at", ...form.questions.map((q) => q.label)])];
    let bytes = chunks.reduce((sum, chunk) => sum + Buffer.byteLength(chunk), 0);
    let rows = 0;

    const cursor = Response.find({ formId: form._id }).sort({ createdAt: 1 }).lean().cursor({ batchSize: BATCH_SIZE });

    for await (const response of cursor) {
        const line = csvLine(responseRow(form, response));
        chunks.push(line);
        bytes += Buffer.byteLength(line);
        rows += 1;

        if (bytes > MAX_CSV_BYTES) {
            throw new ExportError("The export is too large (over 15 MB).");
        }
        if (rows % BATCH_SIZE === 0) {
            signal?.throwIfAborted();
            await onProgress?.(Math.min(99, Math.floor((rows / total) * 100)));
            if (delayMs > 0) {
                await sleep(delayMs, undefined, { signal });
            }
        }
    }
    signal?.throwIfAborted();

    return { filename: `responses-${form._id}.csv`, csv: chunks.join(""), rows };
}
