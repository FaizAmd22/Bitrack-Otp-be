import { Router } from "express";
import { requestOtp, verifyOtp } from "../services/otp.js";

const router = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /otp/send  { email }
router.post("/send", async (req, res) => {
    const { email } = req.body ?? {};
    if (!email || !EMAIL_RE.test(email)) {
        return res.status(400).json({ ok: false, reason: "Email tidak valid." });
    }

    try {
        const { expiresIn } = await requestOtp(email);
        return res.json({ ok: true, message: "OTP terkirim.", expiresIn });
    } catch (err) {
        if (err.code === "COOLDOWN") {
            return res.status(429).json({ ok: false, reason: err.message });
        }
        console.error("send otp error:", err);
        return res.status(500).json({ ok: false, reason: "Gagal mengirim OTP." });
    }
});

// POST /otp/verify  { email, otp }
router.post("/verify", async (req, res) => {
    const { email, otp } = req.body ?? {};
    if (!email || !EMAIL_RE.test(email) || !otp) {
        return res
            .status(400)
            .json({ ok: false, reason: "Email atau OTP tidak valid." });
    }

    try {
        const result = await verifyOtp(email, String(otp));
        return res.status(result.ok ? 200 : 400).json(result);
    } catch (err) {
        console.error("verify otp error:", err);
        return res.status(500).json({ ok: false, reason: "Gagal memverifikasi OTP." });
    }
});

export default router;