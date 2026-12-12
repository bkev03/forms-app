import Form from "../models/Form.js";
import Job, { ACTIVE_STATUSES } from "../models/Job.js";
import { enqueue } from "../services/jobService.js";
import { handleError } from "../utils/handleError.js";

const EXPORT_TYPE = "export_responses";

// Public view of a job: never includes the file itself or worker internals.
function toExport(job) {
    return {
        jobId: String(job._id),
        formId: String(job.formId),
        status: job.status,
        progress: job.progress,
        attempts: job.attempts,
        rows: job.result?.rows,
        error: job.status === "failed" ? job.error : undefined,
        createdAt: job.createdAt,
        finishedAt: job.finishedAt
    };
}

// Other users get the same 404 as for a missing job.
function findOwnJob(req, projection) {
    return Job.findOne({ _id: req.params.jobId, requestedBy: req.user._id }).select(projection);
}

export async function createExport(req, res) {
    let form;
    try {
        form = await Form.findById(req.params.id);
        if (!form) {
            return res.status(404).json({ error: "Form not found." });
        }
        if (form.owner.toString() !== req.user._id.toString()) {
            return res.status(403).json({ error: "You do not own this form." });
        }

        const job = await enqueue({ type: EXPORT_TYPE, formId: form._id, requestedBy: req.user._id });
        res.status(202).location(`/api/exports/${job._id}`).json(toExport(job));
    } catch (error) {
        if (error.code === 11000) {
            // Return the running job, so the client can follow it.
            const active = await Job.findOne({ formId: form._id, type: EXPORT_TYPE, status: { $in: ACTIVE_STATUSES } }).select("_id");
            return res.status(409).json({
                error: "An export of this form is already in progress.",
                jobId: active ? String(active._id) : undefined
            });
        }
        return handleError(error, res, "createExport controller");
    }
}

export async function getExport(req, res) {
    try {
        const job = await findOwnJob(req, "-result.csv");
        if (!job) {
            return res.status(404).json({ error: "Export not found." });
        }
        res.status(200).json(toExport(job));
    } catch (error) {
        return handleError(error, res, "getExport controller");
    }
}

export async function downloadExport(req, res) {
    try {
        const job = await findOwnJob(req);
        if (!job) {
            return res.status(404).json({ error: "Export not found." });
        }
        if (job.status !== "done") {
            return res.status(409).json({ error: "The export is not ready yet." });
        }
        res.status(200)
            .attachment(job.result.filename)
            .type("text/csv; charset=utf-8")
            .send(job.result.csv);
    } catch (error) {
        return handleError(error, res, "downloadExport controller");
    }
}
