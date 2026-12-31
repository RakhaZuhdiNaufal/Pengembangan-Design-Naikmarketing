import { beforeEach, expect, test, vi } from "vitest";

import { mockOptions, resetMock } from "./mock/adapter.js";
import { promptsFor } from "../features/studio/prompts/promptsFor.js";
import * as account from "./account.js";
import * as auth from "./auth.js";
import * as billing from "./billing.js";
import * as client from "./client.js";
import * as studio from "./studio.js";
import * as access from "../hooks/usePlanAccess.js";
import { captureReferral, clearReferral, savedReferral } from "../lib/referral.js";
import * as history from "../hooks/useHistory.js";
import * as authStore from "../stores/authStore.js";

// Setiap tes mulai dari penyimpanan browser yang kosong.
let store;

beforeEach(() => {
  Object.assign(mockOptions, { latency: 0, queuedMs: 0, processingMs: 0, outcome: null });
  store = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  });
  vi.restoreAllMocks();
  resetMock();
  authStore.useAuthStore.setState({ status: "guest", accessToken: null });
});

const starter = { email: "user@contoh.local", password: "User12345" };
const free = { email: "bayar.uji@contoh.local", password: "Bayar12345" };
const image = (options, service = "banner") => ({
  service, type: "image", input: {}, upload_ids: [],
  options: { n: 1, quality: "low", aspect_ratio: "1:1", ...options },
});

test("daftar, verifikasi, lalu masuk", async () => {
  const account = { name: "Baru", email: "baru@contoh.local", password: "Rahasia123" };
  await auth.register(account);
  await expect(auth.login(account)).rejects.toMatchObject({ code: "EMAIL_NOT_VERIFIED" });
  const [mail] = await client.getData("/__mock/mails");
  const body = { email: account.email, otp: mail.subject.slice(-6) };
  await expect(auth.verifyEmail({ ...body, otp: "salah" })).rejects.toMatchObject({ code: "OTP_INVALID" });
  await expect(auth.resendVerification(account.email)).rejects.toMatchObject({ code: "OTP_COOLDOWN" });
  await auth.verifyEmail(body);
  await expect(auth.verifyEmail(body)).rejects.toMatchObject({ code: "OTP_EXPIRED" });
  await auth.login(account);
  expect((await auth.getMe()).plan.slug).toBe("free");
});

test("kode referral dari link disimpan, dikirim saat daftar, dan kedaluwarsa", async () => {
  captureReferral("?utm=x");
  expect(savedReferral()).toBe("");
  captureReferral("?ref=teman");
  captureReferral("?ref=<script>");
  expect(savedReferral()).toBe("TEMAN");
  const account = { name: "Baru", email: "baru@contoh.local", password: "Rahasia123" };
  await expect(auth.register({ ...account, ref: "NGAWUR" })).rejects.toMatchObject({ message: "Kode referral tidak ditemukan." });
  await auth.register({ ...account, ref: savedReferral() });
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 31 * 24 * 60 * 60 * 1000);
  expect(savedReferral()).toBe("");
  clearReferral();
  expect(store.has("dnm_ref")).toBe(false);
});

test("verifikasi lewat tautan ?token=, sekali pakai", async () => {
  const account = { name: "Baru", email: "baru@contoh.local", password: "Rahasia123" };
  await auth.register(account);
  const [mail] = await client.getData("/__mock/mails");
  const token = new URLSearchParams(mail.url.split("?")[1]).get("token");
  await expect(auth.verifyEmail({ token: "salah" })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  await auth.verifyEmail({ token });
  await expect(auth.verifyEmail({ token })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  await auth.login(account);
});

test("kode verifikasi terkunci setelah lima kali salah", async () => {
  const account = { name: "Baru", email: "baru@contoh.local", password: "Rahasia123" };
  await auth.register(account);
  const [mail] = await client.getData("/__mock/mails");
  for (let i = 0; i < 5; i++)
    await expect(auth.verifyEmail({ email: account.email, otp: "salah" })).rejects.toMatchObject({ code: "OTP_INVALID" });
  await expect(auth.verifyEmail({ email: account.email, otp: mail.subject.slice(-6) })).rejects.toMatchObject({ code: "OTP_LOCKED" });
});

test("access token tidak pernah masuk localStorage", async () => {
  await auth.login(starter);
  const { accessToken } = authStore.useAuthStore.getState();
  expect(accessToken).toBeTruthy();
  expect([...store.values()].some((v) => v.includes(accessToken))).toBe(false);
});

test("token kedaluwarsa: banyak request, satu refresh", async () => {
  await auth.login(starter);
  const [, id] = authStore.useAuthStore.getState().accessToken.split(".");
  authStore.useAuthStore.setState({ accessToken: `mock.${id}.1` });
  const post = vi.spyOn(client.api, "post");
  const users = await Promise.all([auth.getMe(), auth.getMe(), auth.getMe()]);
  expect(users.every((u) => u.email === starter.email)).toBe(true);
  expect(post.mock.calls.filter(([url]) => url === "/auth/refresh")).toHaveLength(1);
});

test("refresh ditolak: sesi ditutup", async () => {
  await auth.login(starter);
  authStore.useAuthStore.setState({ accessToken: "mock.x.1" });
  store.delete("dnm_mock_refresh_cookie");
  await expect(auth.getMe()).rejects.toMatchObject({ status: 401 });
  expect(authStore.useAuthStore.getState().status).toBe("guest");
});

test("generate memotong kuota sesuai jumlah gambar", async () => {
  await auth.login(starter);
  const before = await studio.getUsageSummary();
  const { id } = await studio.createGeneration(image({ n: 2, quality: "medium" }), "k1");
  const result = await studio.getGeneration(id);
  expect(result.status).toBe("succeeded");
  expect(result.assets).toHaveLength(2);
  const after = await studio.getUsageSummary();
  expect(before.images_left - after.images_left).toBe(2);
  expect(before.tokens_left - after.tokens_left).toBe(result.total_tokens);
});

test.each(["failed", "rejected", "cancelled"])("%s: semua kuota kembali", async (status) => {
  await auth.login(starter);
  const before = await studio.getUsageSummary();
  if (status === "cancelled") mockOptions.queuedMs = 60_000;
  else mockOptions.outcome = status;
  const { id } = await studio.createGeneration(image({ n: 2 }), "k1");
  expect((await studio.getUsageSummary()).images_left).toBe(before.images_left - 2);
  if (status === "cancelled") await studio.cancelGeneration(id);
  expect((await studio.getGeneration(id)).status).toBe(status);
  expect(await studio.getUsageSummary()).toEqual(before);
});

test("sebagian gambar gagal: hanya yang jadi yang memotong kuota", async () => {
  await auth.login(starter);
  const before = await studio.getUsageSummary();
  mockOptions.outcome = "partial";
  const { id } = await studio.createGeneration(image({ n: 2 }), "k1");
  const result = await studio.getGeneration(id);
  expect(result.assets).toHaveLength(1);
  const after = await studio.getUsageSummary();
  expect(before.images_left - after.images_left).toBe(1);
  expect(before.tokens_left - after.tokens_left).toBe(result.total_tokens);
});

test("generate dari deskripsi: wajib diisi dan tersimpan di hasil", async () => {
  await auth.login(free);
  await expect(studio.createGeneration(image({}, "generate"), "k1")).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  const { id } = await studio.createGeneration({ ...image({}, "generate"), input: { prompt: "kopi susu" } }, "k2");
  expect(await studio.getGeneration(id)).toMatchObject({ status: "succeeded", prompt: "kopi susu" });
});

test("prompt gambar memuat isian form, satu per gambar", () => {
  const input = { brand: "Kopi Senja", brandName: "Kopi Senja", brand_name: "Kopi Senja", product_name: "Kopi Senja", title: "Kopi Senja", hook: "Kopi Senja", prompt: "Kopi Senja" };
  for (const service of ["generate", "banner", "carousel", "gridfeed", "thumbnail", "typography", "menufb", "logoaffiliate", "storyboardaffiliate"]) {
    const prompts = promptsFor(service, input, 2);
    expect(prompts, service).toHaveLength(2);
    for (const prompt of prompts) {
      expect(prompt.toLowerCase(), service).toContain("kopi senja");
      expect(prompt, service).not.toMatch(/^\s*\{|undefined|\[object/);
    }
  }
  const [first, second] = promptsFor("carousel", input, 2);
  expect(first).not.toBe(second);
});

test("klik ganda dengan kunci yang sama hanya memotong kuota sekali", async () => {
  await auth.login(starter);
  const before = await studio.getUsageSummary();
  const [a, b] = await Promise.all([1, 2].map(() => studio.createGeneration(image(), "sama")));
  expect(a.id).toBe(b.id);
  expect(before.images_left - (await studio.getUsageSummary()).images_left).toBe(1);
});

test("batas harian, layanan terkunci, dan token kurang ditolak", async () => {
  await auth.login(free);
  await expect(studio.createGeneration(image({}, "menufb"), "k")).rejects.toMatchObject({ code: "PLAN_REQUIRED" });
  await studio.createGeneration(image(), "k1");
  await studio.createGeneration(image(), "k2");
  await expect(studio.createGeneration(image(), "k3")).rejects.toMatchObject({ code: "DAILY_LIMIT_REACHED" });
  const params = { service: "banner", type: "image", quality: "high", size: "1024x1536", n: 1 };
  expect((await studio.getUsageEstimate(params)).sufficient).toBe(false);
});

test("plan baru aktif setelah order lunas, bukan saat checkout", async () => {
  await auth.login(free);
  const { order_number } = await billing.checkout("starter");
  expect((await billing.getSubscription()).plan.slug).toBe("free");
  await client.postData(`/__mock/orders/${order_number}/pay`);
  await client.postData(`/__mock/orders/${order_number}/pay`);
  expect((await billing.getSubscription()).plan.slug).toBe("starter");
  expect((await billing.getInvoices()).items).toHaveLength(1);
});

test("voucher memotong harga, sekali per akun, dan 100% langsung lunas", async () => {
  await auth.login(free);
  expect(await billing.checkVoucher("starter", "hemat10")).toMatchObject({ voucher_code: "HEMAT10", subtotal: 99000, discount: 9900, total: 89100 });
  await expect(billing.checkVoucher("starter", "NGAWUR")).rejects.toMatchObject({ status: 400 });
  const { order_number } = await billing.checkout("starter", "HEMAT10");
  await client.postData(`/__mock/orders/${order_number}/pay`);
  expect((await billing.getInvoices()).items[0]).toMatchObject({ subtotal: 99000, discount: 9900, total: 89100, voucher_code: "HEMAT10" });
  await expect(billing.checkout("starter", "HEMAT10")).rejects.toMatchObject({ status: 400 });
  expect(await billing.checkout("pro", "GRATIS100")).toMatchObject({ status: "paid", snap_token: null });
  expect((await billing.getSubscription()).plan.slug).toBe("pro");
});

test("masa aktif habis: tenggang 3 hari, lalu kembali ke Free", async () => {
  const day = 24 * 60 * 60_000;
  await auth.login(starter);
  const { current_period_end } = await billing.getSubscription();
  const end = Date.parse(current_period_end);
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    vi.setSystemTime(end + day);
    expect(await billing.getSubscription()).toMatchObject({ status: "grace", plan: { slug: "starter" } });
    await studio.createGeneration(image(), "k1");
    expect((await studio.getUsageSummary()).images_left).toBe(49);
    vi.setSystemTime(end + 3 * day);
    expect(await billing.getSubscription()).toMatchObject({ status: "active", plan: { slug: "free" } });
    expect((await studio.getUsageSummary()).images_left).toBe(5);
    expect((await studio.getUsageHistory()).items.some((l) => l.type === "expire" && l.images === -49)).toBe(true);
  } finally {
    vi.useRealTimers();
  }
});

test("perpanjang saat masa tenggang mengaktifkan plan lagi", async () => {
  await auth.login(starter);
  const { current_period_end } = await billing.getSubscription();
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    vi.setSystemTime(Date.parse(current_period_end) + 1000);
    expect((await billing.getSubscription()).status).toBe("grace");
    const { order_number } = await billing.checkout("starter");
    await client.postData(`/__mock/orders/${order_number}/pay`);
    expect(await billing.getSubscription()).toMatchObject({ status: "active", grace_until: null, plan: { slug: "starter" } });
  } finally {
    vi.useRealTimers();
  }
});

test("riwayat lama diimpor sekali lalu dihapus dari browser", async () => {
  await auth.login(starter);
  const legacy = JSON.stringify([{ id: "1", ts: 1_700_000_000_000, mode: "banner", label: "Lama", prompt: "p", snapshot: { brand: "A" } }]);
  store.set("dnm_history_v1", legacy);
  await history.importLegacyHistory();
  expect(store.has("dnm_history_v1")).toBe(false);
  const { items } = await studio.getHistories();
  expect(history.toEntry(items[0])).toMatchObject({ mode: "banner", label: "Lama", ts: 1_700_000_000_000, snapshot: { brand: "A" } });
  store.set("dnm_history_v1", legacy);
  await history.importLegacyHistory();
  expect(store.has("dnm_history_v1")).toBe(true);
});

test("akses layanan dan opsi mengikuti plan", () => {
  const plan = { services: ["banner"], allowed_qualities: ["low"], allowed_sizes: ["1024x1024"], max_images_per_request: 1 };
  const services = [{ slug: "banner" }, { slug: "menufb" }, { slug: "carousel", is_active: false }];
  expect(["banner", "menufb", "carousel", "gridfeed"].map((s) => access.serviceAccess(s, plan, services)))
    .toEqual(["open", "locked", "inactive", "inactive"]);
  expect(access.generationOptions(plan, {})).toEqual({ qualities: ["low"], ratios: ["1:1"], maxImages: 1 });
  expect(access.generationType({ slug: "logoaffiliate" }, { output_mode: "mockup" })).toBe("image_edit");
  expect(access.generationType({ slug: "facecard", capabilities: [] }, {})).toBe(null);
});

test("live chat: pesan terkirim, lalu balasan admin muncul", async () => {
  await auth.login(starter);
  expect(await account.getSupportMessages()).toEqual([]);
  await expect(account.sendSupportMessage("   ")).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  await account.sendSupportMessage(" Halo admin ");
  expect((await account.getSupportMessages()).map((m) => [m.sender, m.body])).toEqual([["user", "Halo admin"]]);
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 3000);
  expect((await account.getSupportMessages()).map((m) => m.sender)).toEqual(["user", "admin"]);
});
