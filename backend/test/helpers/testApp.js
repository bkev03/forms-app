// Starts the real application against a throwaway database, one per test file.
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";

const SERVER_URL = process.env.TEST_MONGODB_URL || "mongodb://127.0.0.1:27017";

process.env.JWT_SECRET = randomBytes(32).toString("hex");
process.env.LOG_LEVEL ||= "silent";

export const PASSWORD = `Aa1!${randomBytes(12).toString("hex")}`;

export async function startTestApp() {
    // Imported here, so the environment above is set before the logger is created.
    const { createApp } = await import("../../src/app.js");
    const models = await Promise.all(
        ["User", "Form", "Response", "Job"].map(async (name) => (await import(`../../src/models/${name}.js`)).default)
    );

    await mongoose.connect(SERVER_URL, {
        dbName: `quickforms_test_${randomBytes(6).toString("hex")}`,
        serverSelectionTimeoutMS: 5000
    });
    await Promise.all(models.map((model) => model.init()));

    const server = createApp().listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    const base = `http://127.0.0.1:${server.address().port}`;

    async function request(method, path, { token, body, rawBody } = {}) {
        const init = { method, headers: {} };
        if (token) init.headers.Authorization = `Bearer ${token}`;
        if (body !== undefined || rawBody !== undefined) {
            init.headers["Content-Type"] = "application/json";
            init.body = rawBody ?? JSON.stringify(body);
        }
        const response = await fetch(base + path, init);
        const text = await response.text();
        const isJson = response.headers.get("content-type")?.includes("application/json");
        return { status: response.status, headers: response.headers, text, body: isJson ? JSON.parse(text) : undefined };
    }

    async function signup(name, role) {
        const { status, body } = await request("POST", "/api/users/signup", {
            body: { username: name, email: `${name}@example.com`, password: PASSWORD, role }
        });
        if (status !== 201) throw new Error(`signup failed: ${status}`);
        return { id: body._id, token: body.token, email: body.email };
    }

    async function createForm(owner, overrides = {}) {
        const { status, body } = await request("POST", "/api/forms", {
            token: owner.token,
            body: {
                title: "Survey",
                isOpen: true,
                questions: [
                    { label: "Name", type: "short_answer", required: true },
                    { label: "Rating", type: "single_choice", options: ["Good", "Bad"] }
                ],
                ...overrides
            }
        });
        if (status !== 201) throw new Error(`form creation failed: ${status}`);
        return body;
    }

    async function stop() {
        server.closeAllConnections();
        server.close();
        await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    }

    return { request, signup, createForm, stop };
}

export const answersFor = (form, name = "Ann", rating = "Good") => [
    { questionId: form.questions[0]._id, value: name },
    { questionId: form.questions[1]._id, value: rating }
];
