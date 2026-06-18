// Mengirim email OTP lewat REST API Brevo (v3).
// Tidak menyimpan apa pun — murni "kirim email".

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

function buildHtml(otp, ttlMinutes) {
    return `
  <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto;">
    <h2 style="color: #1a1a1a;">Kode Verifikasi</h2>
    <p>Gunakan kode berikut untuk melanjutkan. Jangan bagikan kode ini ke siapa pun.</p>
    <div style="font-size: 32px; font-weight: bold; letter-spacing: 8px;
                background: #f4f4f5; padding: 16px; text-align: center;
                border-radius: 8px; margin: 16px 0;">
      ${otp}
    </div>
    <p style="color: #666; font-size: 14px;">
      Kode berlaku selama ${ttlMinutes} menit.
    </p>
  </div>`;
}

export async function sendOtpEmail(toEmail, otp, ttlMinutes) {
    const res = await fetch(BREVO_API_URL, {
        method: "POST",
        headers: {
            "api-key": process.env.BREVO_API_KEY,
            "Content-Type": "application/json",
            accept: "application/json",
        },
        body: JSON.stringify({
            sender: {
                email: process.env.SENDER_EMAIL,
                name: process.env.SENDER_NAME,
            },
            to: [{ email: toEmail }],
            subject: "Kode OTP Kamu",
            htmlContent: buildHtml(otp, ttlMinutes),
        }),
    });

    if (!res.ok) {
        // Brevo mengembalikan detail error dalam body — penting untuk debugging
        const detail = await res.text();
        throw new Error(`Brevo gagal mengirim (${res.status}): ${detail}`);
    }

    return res.json();
}