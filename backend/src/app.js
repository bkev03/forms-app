import express from "express";
import cors from "cors";
import { requestLogger } from "./middleware/requestLogger.js";
import formRoutes from "./routes/formRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import responseRoutes from "./routes/responseRoutes.js";
import healthRoutes from "./routes/healthRoutes.js";
import { apiNotFound, errorHandler } from "./middleware/errorHandlers.js";

// Builds the Express application without starting a server or touching the
// database, so it can be imported by tests and by the real server bootstrap.
export function createApp() {
    const app = express();

    app.use(requestLogger);
    app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));
    app.use(express.json());

    app.get("/", (req, res) => {
        res.status(200).send("App is running!");
    });

    app.use(healthRoutes);
    app.use("/api/forms", formRoutes);
    app.use("/api/users", userRoutes);
    app.use("/api/responses", responseRoutes);

    app.use("/api", apiNotFound);
    app.use(errorHandler);

    return app;
}
