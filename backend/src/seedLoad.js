// Fills one form with a large number of responses, to make the background
// export and load tests meaningful. Safe to run again: it only adds what is missing.
import "dotenv/config";
import { randomBytes } from "node:crypto";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { connectToDB } from "./config/dbConnect.js";
import User from "./models/User.js";
import Form from "./models/Form.js";
import Response from "./models/Response.js";

const OWNER_EMAIL = "alice@example.com";
const FORM_TITLE = "Load Test Survey";
const DEFAULT_COUNT = 20000;
// Keeps the CSV export well under the size limit of a job document.
const MAX_COUNT = 50000;
const BATCH_SIZE = 2000;
const SPREAD_DAYS = 30;

const RATINGS = ["Excellent", "Good", "Average", "Poor"];
const TOPICS = ["Speed", "Design", "Features", "Support"];
const COMMENTS = ["Works well for me.", "Árvíztűrő tükörfúrógép – accented text check.", "Could be faster, though.", ""];

function readTargetCount() {
    if (process.env.NODE_ENV === "production") {
        throw new Error("Refusing to load test data when NODE_ENV=production.");
    }
    const count = process.env.LOAD_RESPONSES ? Number(process.env.LOAD_RESPONSES) : DEFAULT_COUNT;
    if (!Number.isInteger(count) || count < 1 || count > MAX_COUNT) {
        throw new Error(`LOAD_RESPONSES must be an integer between 1 and ${MAX_COUNT}.`);
    }
    return count;
}

async function findOrCreateForm(owner) {
    const existing = await Form.findOne({ owner: owner._id, title: FORM_TITLE });
    if (existing) {
        return existing;
    }
    return Form.create({
        title: FORM_TITLE,
        description: "Generated data for export and load tests.",
        owner: owner._id,
        isOpen: false,
        questions: [
            { label: "How would you rate it?", type: "single_choice", options: RATINGS, required: true },
            { label: "What matters to you?", type: "multiple_choice", options: TOPICS },
            { label: "Comment", type: "short_answer" }
        ]
    });
}

const username = (i) => `loadtest_${String(i).padStart(5, "0")}`;

// Upsert without Mongoose timestamps, so the generated dates are kept.
const insertIfMissing = (filter, document) => ({
    updateOne: { filter, update: { $setOnInsert: document }, upsert: true, timestamps: false }
});

async function loadBatch(form, from, to, passwordHash) {
    const indexes = Array.from({ length: to - from }, (_, k) => from + k);
    const now = Date.now();

    await User.bulkWrite(indexes.map((i) => insertIfMissing(
        { username: username(i) },
        {
            username: username(i),
            email: `${username(i)}@example.com`,
            password: passwordHash,
            role: "filler",
            createdAt: new Date(now),
            updatedAt: new Date(now)
        }
    )));
    const users = await User.find({ username: { $in: indexes.map(username) } }).select("username").lean();
    const userIds = new Map(users.map((u) => [u.username, u._id]));

    const [rating, topics, comment] = form.questions;
    await Response.bulkWrite(indexes.map((i) => {
        const createdAt = new Date(now - (i % SPREAD_DAYS) * 24 * 60 * 60 * 1000);
        const answers = [
            { questionId: rating._id, value: RATINGS[i % RATINGS.length] },
            { questionId: topics._id, value: TOPICS.filter((_, k) => (i >> k) % 2 === 1) },
            { questionId: comment._id, value: COMMENTS[i % COMMENTS.length] }
        ];
        const userId = userIds.get(username(i));
        return insertIfMissing(
            { formId: form._id, userId },
            { formId: form._id, userId, answers, createdAt, updatedAt: createdAt }
        );
    }));
}

async function seedLoad() {
    try {
        const count = readTargetCount();
        await connectToDB();
        await Promise.all([User.init(), Response.init()]);

        const owner = await User.findOne({ email: OWNER_EMAIL });
        if (!owner) {
            throw new Error("Demo users are missing. Run `npm run seed` first.");
        }
        const form = await findOrCreateForm(owner);

        // Nobody can log in with these accounts: the password is random and discarded.
        const passwordHash = await bcrypt.hash(randomBytes(32).toString("hex"), 10);

        for (let from = 0; from < count; from += BATCH_SIZE) {
            const to = Math.min(from + BATCH_SIZE, count);
            await loadBatch(form, from, to, passwordHash);
            console.log(`  ${to} / ${count}`);
        }

        const total = await Response.countDocuments({ formId: form._id });
        console.log(`Done: "${FORM_TITLE}" (owner ${OWNER_EMAIL}) has ${total} responses.`);
    } catch (error) {
        console.error("Load seed failed:\n", error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
}

seedLoad();
