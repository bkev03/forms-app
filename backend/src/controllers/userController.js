import User from "../models/User.js";
import jwt from "jsonwebtoken";
import { authLoginsTotal } from "../config/metrics.js";

function createToken(_id) {
    return jwt.sign({ _id }, process.env.JWT_SECRET, { expiresIn: '3d' });
}

export async function loginUser(req, res) {
    try {
        const { email, password } = req.body;

        const user = await User.login(email, password);
        const token = createToken(user._id);

        authLoginsTotal.inc({ result: "success" });
        res.status(200).json({ _id: user._id, email, role: user.role, token, message: "Successful login." });
    } catch (error) {
        authLoginsTotal.inc({ result: "failure" });
        req.log.warn({ reason: error.message }, "Login failed.");
        res.status(400).json({ error: error.message });
    }
}

export async function signupUser(req, res) {
    try {
        const { username, email, password, role } = req.body;

        const newUser = await User.signup(username, email, password, role);
        const token = createToken(newUser._id);

        res.status(201).json({ _id: newUser._id, email, role: newUser.role, token, message: "Successful signup." });
    } catch (error) {
        // Duplicate-key messages contain the submitted value, so do not log them.
        req.log.warn({ reason: error.code === 11000 ? "duplicate key" : error.message }, "Signup failed.");
        res.status(400).json({ error: error.message });
    }
}

export async function getCurrentUser(req, res) {
    res.status(200).json(req.user);
}
