// Uji pengiriman OTP lewat server SMTP tiruan di komputer sendiri: berhasil, SSL rusak, login ditolak, terputus, tidak merespons.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import { execSync } from "node:child_process";

let mode = "ok";
const sockets = new Set();
const smtp = net.createServer((sock) => {
  sockets.add(sock);
  sock.on("close", () => sockets.delete(sock)).on("error", () => {});
  if (mode === "silent") return;
  if (mode === "drop") return sock.destroy();
  let inData = false;
  sock.write("220 tes ESMTP\r\n");
  sock.on("data", (buf) => {
    const line = buf.toString();
    if (inData) {
      if (!line.endsWith("\r\n.\r\n")) return;
      inData = false;
      return sock.write("250 OK\r\n");
    }
    if (/^EHLO/i.test(line)) return sock.write(mode === "ssl" ? "250-tes\r\n250 STARTTLS\r\n" : "250-tes\r\n250 AUTH PLAIN\r\n");
    if (/^STARTTLS/i.test(line)) return sock.write("220 siap\r\n", () => sock.write("ini bukan TLS\r\n"));
    if (/^AUTH/i.test(line)) return sock.write(mode === "auth" ? "535 ditolak\r\n" : "235 OK\r\n");
    if (/^RCPT/i.test(line) && mode === "rejected") return sock.write("550 tidak ada\r\n");
    if (/^DATA/i.test(line)) return (inData = true), sock.write("354 lanjut\r\n");
    if (/^QUIT/i.test(line)) return sock.end("221 dah\r\n");
    sock.write("250 OK\r\n");
  });
});
await new Promise((ok) => smtp.listen(0, "127.0.0.1", ok));

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || "mysql://root:@localhost:3306/design_naikmarketing_test";
process.env.NODE_ENV = "test";
Object.assign(process.env, { SMTP_HOST: "127.0.0.1", SMTP_PORT: String(smtp.address().port), SMTP_SECURE: "false", SMTP_USER: "tes", SMTP_PASS: "tes" });
execSync("npx prisma migrate deploy", { env: process.env, stdio: "ignore" });

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/lib/prisma.js");
const { checkedFetch } = await import("./spec.js");
const errors = [];
console.error = (...a) => errors.push(a.join(" "));

let server;
const clean = () => prisma.user.deleteMany({ where: { email: { endsWith: "@mail.test" } } });
const post = async (path, body) => {
  const res = await checkedFetch(`http://localhost:${server.address().port}/api/v1${path}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  return { status: res.status, ...(await res.json()) };
};
const register = (name) => post("/auth/register", { name: "Tes Email", email: `${name}@mail.test`, password: "Rahasia123" });

before(async () => {
  await clean();
  await new Promise((ok) => (server = createApp().listen(0, ok)));
});
after(async () => {
  server.close();
  sockets.forEach((s) => s.destroy());
  smtp.close();
  await clean();
  await prisma.$disconnect();
});

test("SMTP normal: email_sent true", async () => {
  mode = "ok";
  const r = await register("ok");
  assert.equal(r.status, 201);
  assert.equal(r.data.email_sent, true);
  assert.deepEqual(r.data.verification, { email_sent: true, error: null, message: "Email berhasil dikirim.", expires_in: 600, resend_after: 60 });
});

test("lupa password: SMTP normal mengirim tautan, SMTP bermasalah membalas error yang sama untuk semua email", async () => {
  mode = "ok";
  await register("lupa");
  const forgot = (name) => post("/auth/forgot-password", { email: `${name}@mail.test` });
  const resets = () => prisma.passwordReset.count({ where: { user: { email: "lupa@mail.test" } } });
  assert.equal((await forgot("lupa")).status, 200);
  assert.equal(await resets(), 1);
  assert.equal((await forgot("tidakada")).status, 200);

  mode = "auth";
  const [known, unknown] = [await forgot("lupa"), await forgot("tidakada")];
  assert.equal(known.status, 502);
  assert.equal(known.error.code, "SMTP_AUTH_FAILED");
  assert.deepEqual(known, unknown);
  assert.equal(await resets(), 1); // tautan lama tetap berlaku
});

for (const [name, code, hint] of [["ssl", "SMTP_SSL_ERROR", /SSL\/TLS/], ["auth", "SMTP_AUTH_FAILED", /SMTP_USER atau SMTP_PASS/], ["drop", "SMTP_CONNECTION_FAILED", /SMTP/], ["rejected", "SMTP_RECIPIENT_REJECTED", /Alamat tujuan/], ["silent", "SMTP_TIMEOUT", /tidak merespons/]]) {
  test(`SMTP bermasalah (${name}): daftar tidak mengaku terkirim, kirim ulang bisa langsung dicoba`, async () => {
    mode = name;
    errors.length = 0;
    const started = Date.now();
    const r = await register(name);
    assert.ok(Date.now() - started < 28_000, "harus selesai sebelum batas 30 detik di frontend");
    assert.equal(r.status, 201);
    assert.equal(r.data.email_sent, false);
    assert.equal(r.data.verification.error, code);
    assert.ok(r.data.verification.message);
    assert.equal(r.data.verification.resend_after, 0);
    assert.match(errors.join("\n"), hint);

    const email = `${name}@mail.test`;
    if (name !== "silent") {
      const failed = await post("/auth/resend-verification", { email });
      assert.equal(failed.status, 502);
      assert.equal(failed.error.code, code);
    }
    mode = "ok";
    assert.equal((await post("/auth/resend-verification", { email })).status, 200);
  });
}

test("API lama: kirim ulang kode dan lupa password berhasil kalau SMTP normal", async () => {
  mode = "ok";
  const legacy = async (path, body, token) => {
    const res = await checkedFetch(`http://localhost:${server.address().port}/api${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body && JSON.stringify(body),
    });
    return { status: res.status, ...(await res.json()) };
  };
  const email = "lama@mail.test";
  const reg = await legacy("/register", { name: "Tes Lama", email, password: "Rahasia123" });
  await prisma.emailVerification.deleteMany({ where: { userId: reg.user.id } }); // lewati jeda 60 detik
  const again = await legacy("/email/resend-otp", undefined, reg.access_token);
  assert.deepEqual([again.status, again.verification.email_sent], [200, true]);
  assert.equal((await legacy("/forgot-password", { email })).status, 200);
});
