# OTP Backend (Node.js + Redis + Brevo)

Backend untuk mengirim & memverifikasi OTP via email. OTP disimpan di Redis
dengan TTL (auto-hapus), bukan database. Aman terhadap race condition.

## Struktur

```
src/
├── server.js              # entry point Express
├── config/redis.js        # koneksi Redis
├── services/
│   ├── email.js           # kirim email via Brevo
│   └── otp.js             # generate, simpan, verifikasi (atomic)
└── routes/otp.routes.js   # POST /otp/send, POST /otp/verify
```

## Setup

1. Install dependency:
   ```bash
   npm install
   ```

2. Salin `.env.example` jadi `.env`, lalu isi nilainya:
   ```bash
   cp .env.example .env
   ```

3. Jalankan Redis lokal (paling cepat pakai Docker):
   ```bash
   docker run -d -p 6379:6379 redis
   ```

4. Jalankan server:
   ```bash
   npm run dev    # mode watch (auto-restart)
   # atau
   npm start
   ```

## Endpoint

### Kirim OTP
```
POST /otp/send
Content-Type: application/json

{ "email": "user@example.com" }
```
Respons sukses: `{ "ok": true, "message": "OTP terkirim.", "expiresIn": 300 }`

### Verifikasi OTP
```
POST /otp/verify
Content-Type: application/json

{ "email": "user@example.com", "otp": "123456" }
```
Respons sukses: `{ "ok": true }`

## Cara dapat API key Brevo

1. Login ke https://app.brevo.com
2. Klik nama akun di kanan atas → **Settings** → **SMTP & API**
3. Buka tab **API Keys** → **Generate a new API key**
4. Beri nama (mis. `otp-backend-prod`), klik **Generate**
5. **Salin langsung** — key hanya tampil sekali, diawali `xkeysib-`
6. Tempel ke `BREVO_API_KEY` di file `.env`

⚠️ API key ≠ SMTP key. Pakai yang dari tab **API Keys** (xkeysib-...),
bukan SMTP password.

## PENTING: Verifikasi sender dulu

Brevo menolak kirim dari email yang belum diverifikasi. Pilih salah satu:

- **Cepat (tanpa domain):** Brevo → **Senders, Domains & Dedicated IPs**
  → tab **Senders** → tambah email (mis. gmail-mu) → klik link verifikasi
  di inbox. Set `SENDER_EMAIL` ke email itu.
- **Produksi (punya domain):** verifikasi domain via DNS (SPF/DKIM) supaya
  bisa pakai `noreply@domainmu.id` dan deliverability lebih baik.

## Parameter yang bisa disesuaikan (src/services/otp.js)

| Konstanta      | Default | Arti                              |
| -------------- | ------- | --------------------------------- |
| `OTP_TTL`      | 300     | Umur OTP (detik) = 5 menit        |
| `COOLDOWN`     | 60      | Jeda antar permintaan OTP (detik) |
| `MAX_ATTEMPTS` | 5       | Maksimal percobaan verifikasi     |

## Untuk produksi (Redis hosted)

Ganti `REDIS_URL` dengan URL Redis hosted. Free tier yang umum: Upstash,
Redis Cloud, Railway. Format biasanya `rediss://default:password@host:port`
(perhatikan `rediss://` dengan TLS).