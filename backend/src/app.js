import express from "express";
import cors from "cors";
import { requestLogger } from "./middleware/requestLogger.js";
import { httpMetrics } from "./middleware/httpMetrics.js";
import formRoutes from "./routes/formRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import responseRoutes from "./routes/responseRoutes.js";
import healthRoutes from "./routes/healthRoutes.js";
import exportRoutes from "./routes/exportRoutes.js";
import { apiNotFound, errorHandler } from "./middleware/errorHandlers.js";

// Remembers where a router is mounted; Express forgets it when an error leaves
// the router, and the metrics need the full route template.
function mount(app, path, router) {
    app.use(path, (req, res, next) => {
        res.locals.mountPath = path;
        next();
    }, router);
}

// Builds the Express application without starting a server or touching the
// database, so it can be imported by tests and by the real server bootstrap.
export function createApp() {
    const app = express();

    app.use(requestLogger);
    app.use(httpMetrics);
    app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));
    app.use(express.json());

    app.get("/", (req, res) => {
        res.status(200).send("App is running!");
    });

    app.use(healthRoutes);
    mount(app, "/api/forms", formRoutes);
    mount(app, "/api/users", userRoutes);
    mount(app, "/api/responses", responseRoutes);
    mount(app, "/api/exports", exportRoutes);

    app.use("/api", apiNotFound);
    app.use(errorHandler);

    return app;
}
