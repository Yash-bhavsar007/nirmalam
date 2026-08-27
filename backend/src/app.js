import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import path from "path";
import { fileURLToPath } from "url";

// Route imports
import authRoutes from "./routes/authRoutes.js";
import complaintRoutes from "./routes/complaintRoutes.js";
import driverRoutes from "./routes/driverRoutes.js";
import taskRoutes from "./routes/taskRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import mlRoutes from "./routes/mlRoutes.js";
import hotspotRoutes from "./routes/hotspotRoutes.js";
import greenCreditRoutes from "./routes/greenCreditRoutes.js";

// Error Handler
import { errorHandler } from "./middleware/errorHandler.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Security Headers
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginEmbedderPolicy: false,
  }),
);

// Permissive CORS Configuration (Allows localhost, Railway domains, and custom URLs)
app.use(
  cors({
    origin: true,
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  }),
);

// Request Logging
if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
} else {
  app.use(morgan("combined"));
}

// Body Parsers
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

import fs from "fs";

// Ensure primary uploads directory exists at startup
const primaryUploadsDir = path.resolve(__dirname, "../uploads");
if (!fs.existsSync(primaryUploadsDir)) {
  try {
    fs.mkdirSync(primaryUploadsDir, { recursive: true });
  } catch (err) {
    console.warn("Failed to create uploads directory:", err.message);
  }
}

// Multi-path static file serving for uploads with permissive CORP / CORS headers
const candidateUploadDirs = [
  primaryUploadsDir,
  path.resolve(__dirname, "../../uploads"),
  path.resolve(process.cwd(), "uploads"),
  path.resolve(process.cwd(), "backend/uploads"),
  "/app/uploads",
  "/app/backend/uploads",
  path.resolve(__dirname, "../public/uploads"),
];

const staticOptions = {
  maxAge: "1d",
  setHeaders: (res) => {
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    res.setHeader("Access-Control-Allow-Origin", "*");
  }
};

for (const uDir of candidateUploadDirs) {
  if (fs.existsSync(uDir)) {
    app.use("/uploads", express.static(uDir, staticOptions));
    app.use("/api/uploads", express.static(uDir, staticOptions));
  }
}

// Multi-path static frontend asset serving (prioritizing fresh compiled dist builds)
const candidateDirs = [
  path.resolve(__dirname, "../../dist"),
  path.resolve(process.cwd(), "dist"),
  "/app/dist",
  path.resolve(__dirname, "../dist"),
  path.resolve(process.cwd(), "backend/dist"),
  "/app/backend/dist",
  path.resolve(__dirname, "../public"),
  path.resolve(process.cwd(), "backend/public"),
  path.resolve(process.cwd(), "public"),
  path.resolve(__dirname, "../../public"),
  "/app/public",
];

let frontendDir = null;
for (const d of candidateDirs) {
  if (fs.existsSync(path.join(d, "index.html"))) {
    frontendDir = d;
    break;
  }
}

console.log("[Static Frontend Directory Mounted]:", frontendDir);

if (frontendDir) {
  // Static files with strict no-cache to force browsers to load fresh updates
  app.use(express.static(frontendDir, {
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
  }));
  const assetsDir = path.join(frontendDir, "assets");
  if (fs.existsSync(assetsDir)) {
    app.use("/assets", express.static(assetsDir, {
      setHeaders: (res) => {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      }
    }));
  }
}

// Health Check API
app.get("/api/health", (req, res) => {
  res.json({
    status: "online",
    timestamp: new Date().toISOString(),
    service: "Smart Waste Management Platform Backend",
    version: "1.0.0",
  });
});

// API Routes Mounting
app.use("/api/auth", authRoutes);
app.use("/api/complaints", complaintRoutes);
app.use("/api/sanitation-workers", driverRoutes);
app.use("/api/workers", driverRoutes);
app.use("/api/drivers", driverRoutes);
app.use("/api/driver", driverRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/users", userRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/routes", analyticsRoutes);
app.use("/api/ml", mlRoutes);
app.use("/api/hotspots", hotspotRoutes);
app.use("/api/green-credits", greenCreditRoutes);

// 404 Fallback for unknown API routes
app.use("/api/*", (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint ${req.originalUrl} not found`,
  });
});

// SPA Fallback: Serve React index.html ONLY for page navigation routes
app.get("*", (req, res, next) => {
  if (
    req.path.startsWith("/api") ||
    req.path.startsWith("/uploads") ||
    req.path.startsWith("/assets") ||
    req.path.includes(".")
  ) {
    return next();
  }
  if (frontendDir) {
    const indexPath = path.join(frontendDir, "index.html");
    if (fs.existsSync(indexPath)) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      return res.sendFile(indexPath);
    }
  }
  res.status(200).send("<!DOCTYPE html><html><body><h2>Nirmalam Live</h2><p>API is active at /api/health</p></body></html>");
});

// Central Error Handler
app.use(errorHandler);

export default app;
