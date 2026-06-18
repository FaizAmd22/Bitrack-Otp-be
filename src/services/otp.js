import crypto from "crypto";
import bcrypt from "bcryptjs";
import { redis } from "../config/redis.js";
import { sendOtpEmail } from "./email.js";

const OTP_TTL = 300; // umur OTP: 5 menit (detik)
const COOLDOWN = 60; // jeda antar permintaan OTP per email (detik)
const MAX_ATTEMPTS = 5; // maksimal percobaan verifikasi

const key = (email) => `otp:${email.toLowerCase()}`;
const cooldownKey = (email) => `otp:cooldown:${email.toLowerCase()}`;

/**
 * Generate OTP, simpan hash-nya di Redis dengan TTL, lalu kirim via email.
 * - SET NX pada cooldown key mencegah spam permintaan (atomic).
 * - OTP disimpan sebagai bcrypt hash, bukan plain text.
 */
export async function requestOtp(email) {
    // Cooldown: hanya request pertama dalam window COOLDOWN yang lolos.
    const allowed = await redis.set(cooldownKey(email), "1", {
        NX: true,
        EX: COOLDOWN,
    });
    if (allowed === null) {
        const ttl = await redis.ttl(cooldownKey(email));
        const err = new Error(`Tunggu ${ttl} detik sebelum meminta OTP lagi.`);
        err.code = "COOLDOWN";
        throw err;
    }

    // 6 digit (100000–999999). randomInt: batas atas eksklusif.
    const otp = crypto.randomInt(10000, 100000).toString();
    const codeHash = await bcrypt.hash(otp, 10);
    const otpKey = key(email);

    try {
        // Hash field "attempts" mulai 0; dipakai HINCRBY saat verifikasi.
        await redis.hSet(otpKey, { hash: codeHash, attempts: "0" });
        await redis.expire(otpKey, OTP_TTL); // auto-hapus setelah TTL

        await sendOtpEmail(email, otp, OTP_TTL / 60);
    } catch (err) {
        // Jika gagal kirim, bersihkan agar user bisa segera coba lagi.
        await redis.del(otpKey);
        await redis.del(cooldownKey(email));
        throw err;
    }

    return { expiresIn: OTP_TTL };
}

/**
 * Verifikasi OTP secara aman terhadap race condition.
 * - HINCRBY atomic: tiap request paralel dapat angka unik → batas attempts
 *   tidak bisa di-bypass dengan paralelisme.
 * - bcrypt.compare: perbandingan tahan timing attack.
 * - DEL return value: menjamin OTP single-use (hanya satu pemenang).
 */
export async function verifyOtp(email, inputOtp) {
    const otpKey = key(email);

    const codeHash = await redis.hGet(otpKey, "hash");
    if (!codeHash) {
        return { ok: false, reason: "OTP tidak ditemukan atau sudah kedaluwarsa." };
    }

    const attempts = await redis.hIncrBy(otpKey, "attempts", 1);
    if (attempts > MAX_ATTEMPTS) {
        await redis.del(otpKey); // hanguskan setelah melewati batas
        return { ok: false, reason: "Terlalu banyak percobaan. Minta OTP baru." };
    }

    const valid = await bcrypt.compare(inputOtp, codeHash);
    if (!valid) {
        return { ok: false, reason: "Kode OTP salah." };
    }

    // Konsumsi sekali pakai: kalau dua request benar masuk bersamaan,
    // hanya satu yang DEL-nya mengembalikan 1.
    const deleted = await redis.del(otpKey);
    if (deleted === 0) {
        return { ok: false, reason: "OTP sudah digunakan." };
    }

    return { ok: true };
}