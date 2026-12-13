import express from "express";
import { getExport, downloadExport } from "../controllers/exportController.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

router.get("/:jobId", requireAuth, requireRole('editor'), getExport);
router.get("/:jobId/download", requireAuth, requireRole('editor'), downloadExport);

export default router;
