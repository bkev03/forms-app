import mongoose from "mongoose";
import { logger } from "../config/logger.js";

const AnswerSchema = new mongoose.Schema({
    questionId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    value: mongoose.Schema.Types.Mixed
});

const ResponseSchema = new mongoose.Schema({
    formId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Form',
        required: true
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    answers: [AnswerSchema]
}, { timestamps: true });

// One response per user per form, guaranteed by the database.
ResponseSchema.index({ formId: 1, userId: 1 }, { unique: true });
ResponseSchema.index({ formId: 1, createdAt: -1 });
ResponseSchema.index({ userId: 1, createdAt: -1 });

const Response = mongoose.model("Response", ResponseSchema);

// A failed index build (e.g. existing duplicates) must not go unnoticed.
Response.on("index", (error) => {
    if (error) {
        logger.error({ err: error }, "Could not create the Response indexes.");
    }
});

export default Response;