import mongoose from "mongoose";
import dotenv from "dotenv";
import validator from "validator";
import { connectToDB } from "./config/dbConnect.js";
import User from "./models/User.js";
import Form from "./models/Form.js";
import Response from "./models/Response.js";

dotenv.config();

// Usernames and e-mails are fixed; the shared password comes from SEED_PASSWORD.
const SAMPLE_USERS = [
    { username: "alice_editor", email: "alice@example.com", role: "editor" },
    { username: "bob_editor",   email: "bob@example.com",   role: "editor" },
    { username: "carol_editor", email: "carol@example.com", role: "editor" },
    { username: "dave_filler",  email: "dave@example.com",  role: "filler" },
    { username: "eve_filler",   email: "eve@example.com",   role: "filler" },
    { username: "frank_filler", email: "frank@example.com", role: "filler" }
];

function readSeedPassword() {
    if (process.env.NODE_ENV === "production") {
        throw new Error("Refusing to seed demo data when NODE_ENV=production.");
    }

    const password = process.env.SEED_PASSWORD;
    if (!password) {
        throw new Error("SEED_PASSWORD is not set. Set it in backend/.env or the environment before seeding.");
    }
    if (!validator.isStrongPassword(password)) {
        throw new Error("SEED_PASSWORD is not strong enough (min. 8 characters with lowercase, uppercase, number and symbol).");
    }
    return password;
}

function buildSampleForms(editors) {
    const [alice, bob, carol] = editors;

    return [
        {
            title: "Customer Satisfaction Survey",
            description: "Help us improve by sharing your experience with our service.",
            owner: alice._id,
            isOpen: true,
            questions: [
                { label: "What is your name?", type: "short_answer", required: false },
                { label: "How satisfied are you with our service?", type: "single_choice", options: ["Very satisfied", "Satisfied", "Neutral", "Unsatisfied"], required: true },
                { label: "Which features do you use?", type: "multiple_choice", options: ["Forms", "Reports", "Analytics", "Integrations"], required: false },
                { label: "Any additional comments?", type: "long_answer", required: false }
            ]
        },
        {
            title: "Job Application Form",
            description: "Apply for the open Software Engineer position at our company.",
            owner: alice._id,
            isOpen: true,
            questions: [
                { label: "Full name", type: "short_answer", required: true },
                { label: "Years of experience", type: "dropdown", options: ["0-1", "2-4", "5-9", "10+"], required: true },
                { label: "Preferred technologies", type: "multiple_choice", options: ["JavaScript", "Python", "Java", "Go", "Rust"], required: true },
                { label: "Why do you want to join us?", type: "long_answer", required: true }
            ]
        },
        {
            title: "Event Feedback",
            description: "Tell us what you thought of last week's conference.",
            owner: bob._id,
            isOpen: true,
            questions: [
                { label: "How would you rate the event overall?", type: "single_choice", options: ["Excellent", "Good", "Average", "Poor"], required: true },
                { label: "Which sessions did you attend?", type: "multiple_choice", options: ["Keynote", "Workshop A", "Workshop B", "Panel discussion"], required: false },
                { label: "Suggestions for next year", type: "long_answer", required: false }
            ]
        },
        {
            title: "Product Research Survey",
            description: "Internal draft — not yet published.",
            owner: bob._id,
            isOpen: false,
            questions: [
                { label: "What problems do you face daily?", type: "long_answer", required: true },
                { label: "How often would you use this tool?", type: "single_choice", options: ["Daily", "Weekly", "Monthly", "Rarely"], required: true }
            ]
        },
        {
            title: "Course Evaluation",
            description: "Evaluate the recent online course you completed.",
            owner: carol._id,
            isOpen: true,
            questions: [
                { label: "Course title", type: "short_answer", required: true },
                { label: "Was the content clear?", type: "single_choice", options: ["Yes", "Mostly", "Sometimes", "No"], required: true },
                { label: "What topics need more depth?", type: "long_answer", required: false },
                { label: "Would you recommend the course?", type: "dropdown", options: ["Definitely", "Probably", "Not sure", "No"], required: true }
            ]
        },
        {
            title: "Internal Team Survey",
            description: "Quarterly internal team check-in (draft).",
            owner: carol._id,
            isOpen: false,
            questions: [
                { label: "How are you feeling this quarter?", type: "single_choice", options: ["Great", "Okay", "Struggling"], required: true },
                { label: "Anything blocking you?", type: "long_answer", required: false }
            ]
        }
    ];
}

function buildSampleResponses(forms, fillers) {
    const [satisfaction, jobApp, eventFb, , courseEval] = forms;
    const [dave, eve, frank] = fillers;

    return [
        {
            formId: satisfaction._id,
            userId: dave._id,
            answers: [
                { questionId: satisfaction.questions[0]._id, value: "Dave Smith" },
                { questionId: satisfaction.questions[1]._id, value: "Very satisfied" },
                { questionId: satisfaction.questions[2]._id, value: ["Forms", "Analytics"] },
                { questionId: satisfaction.questions[3]._id, value: "Keep up the good work!" }
            ]
        },
        {
            formId: satisfaction._id,
            userId: eve._id,
            answers: [
                { questionId: satisfaction.questions[0]._id, value: "Eve Johnson" },
                { questionId: satisfaction.questions[1]._id, value: "Satisfied" },
                { questionId: satisfaction.questions[2]._id, value: ["Forms"] },
                { questionId: satisfaction.questions[3]._id, value: "Would love a dark mode." }
            ]
        },
        {
            formId: jobApp._id,
            userId: frank._id,
            answers: [
                { questionId: jobApp.questions[0]._id, value: "Frank Miller" },
                { questionId: jobApp.questions[1]._id, value: "5-9" },
                { questionId: jobApp.questions[2]._id, value: ["JavaScript", "Python", "Go"] },
                { questionId: jobApp.questions[3]._id, value: "I am passionate about building great products and your team's mission resonates with me." }
            ]
        },
        {
            formId: eventFb._id,
            userId: dave._id,
            answers: [
                { questionId: eventFb.questions[0]._id, value: "Excellent" },
                { questionId: eventFb.questions[1]._id, value: ["Keynote", "Workshop A"] },
                { questionId: eventFb.questions[2]._id, value: "More hands-on workshops, please." }
            ]
        },
        {
            formId: eventFb._id,
            userId: eve._id,
            answers: [
                { questionId: eventFb.questions[0]._id, value: "Good" },
                { questionId: eventFb.questions[1]._id, value: ["Panel discussion"] },
                { questionId: eventFb.questions[2]._id, value: "Longer breaks between sessions." }
            ]
        },
        {
            formId: courseEval._id,
            userId: frank._id,
            answers: [
                { questionId: courseEval.questions[0]._id, value: "Intro to MongoDB" },
                { questionId: courseEval.questions[1]._id, value: "Mostly" },
                { questionId: courseEval.questions[2]._id, value: "Aggregation pipelines could use deeper coverage." },
                { questionId: courseEval.questions[3]._id, value: "Probably" }
            ]
        }
    ];
}

async function seed() {
    try {
        const seedPassword = readSeedPassword();
        await connectToDB();

        const [userCount, formCount, responseCount] = await Promise.all([
            User.countDocuments(),
            Form.countDocuments(),
            Response.countDocuments()
        ]);

        if (userCount > 0 || formCount > 0 || responseCount > 0) {
            console.log("Database is not empty — skipping seed.");
            console.log(`  Users: ${userCount}, Forms: ${formCount}, Responses: ${responseCount}`);
            await mongoose.disconnect();
            return;
        }

        console.log("Empty database detected — seeding sample data...");

        const createdUsers = [];
        for (const u of SAMPLE_USERS) {
            const user = await User.signup(u.username, u.email, seedPassword, u.role);
            createdUsers.push(user);
        }
        console.log(`  Created ${createdUsers.length} users.`);

        const editors = createdUsers.filter(u => u.role === "editor");
        const fillers = createdUsers.filter(u => u.role === "filler");

        const formDocs = buildSampleForms(editors);
        const createdForms = await Form.create(formDocs);
        console.log(`  Created ${createdForms.length} forms.`);

        const responseDocs = buildSampleResponses(createdForms, fillers);
        const createdResponses = await Response.insertMany(responseDocs);
        console.log(`  Created ${createdResponses.length} responses.`);

        console.log("Seed completed successfully.");
    } catch (error) {
        console.error("Seed failed:\n", error);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
}

seed();
