import "dotenv/config";
import express from "express";
import otpRoutes from "./routes/otp.routes.js";
import { connectRedis } from "./config/redis.js";

const app = express();
app.use(express.json());

// Health check
app.get("/health", (_req, res) => res.json({ ok: true }));

// Routes OTP
app.use("/otp", otpRoutes);

const PORT = process.env.PORT || 3000;

connectRedis()
    .then(() => {
        app.listen(PORT, () =>
            console.log(`🚀 Server berjalan di http://localhost:${PORT}`)
        );
    })
    .catch((err) => {
        console.error("Gagal start server:", err);
        process.exit(1);
    });