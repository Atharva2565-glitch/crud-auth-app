const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const authRoutes = require("./routes/authRoutes");
const studentRoutes = require("./routes/studentRoutes");

const app = express();

// JWT_SECRET: required in production (Render generates one via the
// blueprint). Locally, fall back to a dev-only secret so the auth flow
// works out of the box — never rely on this fallback in production.
if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === "production") {
    console.warn(
      "WARNING: JWT_SECRET is not set in production — set a long random secret in your host's env settings."
    );
  } else {
    process.env.JWT_SECRET = "dev-only-secret-change-me";
    console.warn("JWT_SECRET not set — using a dev-only fallback secret.");
  }
}

// Middleware — in production the frontend is served from this same
// origin (see below), so CORS only matters for local dev. Set
// CORS_ORIGIN=https://your-site.example.com[,more] to restrict it.
const corsOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);
app.use(cors(corsOrigins.length ? { origin: corsOrigins } : {}));
app.use(express.json());

// MongoDB Connection (guarded so the server still starts — with a clear
// warning — when MONGO_URI is not configured yet)
if (process.env.MONGO_URI) {
  mongoose
    .connect(process.env.MONGO_URI)
    .then(() => {
      console.log("MongoDB Connected Successfully");
    })
    .catch((error) => {
      console.log("MongoDB Connection Error:", error.message);
    });
} else {
  console.warn(
    "MONGO_URI is not set — database routes will fail until it is configured. See backend/.env.example"
  );
}

// Health check (used by Render + handy for smoke tests)
const DB_STATES = ["disconnected", "connected", "connecting", "disconnecting"];
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    db: DB_STATES[mongoose.connection.readyState] || "unknown",
    uptimeSeconds: Math.round(process.uptime()),
  });
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/students", studentRoutes);

// Production: serve the built frontend (frontend/dist) from this server.
// The Render build command builds it before starting the backend, so a
// single web service hosts the whole app — no CORS or API-URL config —
// and React Router paths (/login, /students) work via the SPA fallback.
const frontendDist = path.join(__dirname, "..", "frontend", "dist");
const hasFrontend = fs.existsSync(path.join(frontendDist, "index.html"));
if (hasFrontend) {
  app.use(express.static(frontendDist));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    res.sendFile(path.join(frontendDist, "index.html"));
  });
} else {
  // Home route (local dev without a frontend build)
  app.get("/", (req, res) => {
    res.json({
      message: "Student CRUD and Authentication API",
    });
  });
}

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

// Server (Render provides PORT in production)
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
