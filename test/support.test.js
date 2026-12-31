// Live chat: sisi user (/api/v1) dan sisi admin (/api/admin).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || "mysql://root:@localhost:3306/design_naikmarketing_test";
process.env.SMTP_HOST = "";
process.env.NODE_ENV = "test";
execSync("npx prisma migrate deploy", { env: process.env, stdio: "ignore" });

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/lib/prisma.js");
const { checkedFetch } = await import("./spec.js");
const { hashPassword } = await import("../src/services/passwords.js");

const PASSWORD = "Rahasia123";
const CHAT = "/api/v1/support/messages";
const ADMIN = "/api/admin/support/conversations";
let server, base, password, admin, adminToken;

const clean = () => prisma.user.deleteMany({ where: { email: { endsWith: "@chat.test" } } });

async function call(token, method, path, body) {
  const res = await checkedFetch(base + path, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, ...(await res.json()) };
}
const make = (name, extra) =>
  prisma.user.create({ data: { name, email: `${name}@chat.test`, password, status: "active", emailVerifiedAt: new Date(), ...extra } });
async function newUser(name) {
  const user = await make(name);
  const { data } = await call(null, "POST", "/api/v1/auth/login", { email: user.email, password: PASSWORD });
  const token = data.access_token;
  return {
    id: user.id,
    token,
    send: (body) => call(token, "POST", CHAT, { body }),
    messages: (query = "") => call(token, "GET", CHAT + query),
    notices: async () => (await call(token, "GET", "/api/v1/notifications")).data.filter((n) => n.type === "support"),
  };
}
const asAdmin = (method, path, body) => call(adminToken, method, ADMIN + path, body);
const reply = (id, body) => asAdmin("POST", `/${id}/messages`, { body });

before(async () => {
  await clean();
  password = await hashPassword(PASSWORD);
  admin = await make("admin", { role: "admin" });
  await new Promise((ok) => (server = createApp().listen(0, ok)));
  base = `http://localhost:${server.address().port}`;
  adminToken = (await call(null, "POST", "/api/login", { email: admin.email, password: PASSWORD })).access_token;
});
after(async () => {
  server?.close(); // lebih dulu, supaya tes tidak menggantung kalau pembersihan gagal
  await clean();
  await prisma.$disconnect();
});

test("user mengirim, admin membalas, keduanya melihat urutan yang sama", async () => {
  const u = await newUser("alur");
  assert.deepEqual((await u.messages()).data, []);
  const sent = await u.send("  Halo admin\r\nsaya butuh bantuan 🙏  ");
  assert.equal(sent.status, 201);
  assert.equal(sent.data.body, "Halo admin\nsaya butuh bantuan 🙏");
  const answer = await reply(u.id, "Siap, ada apa?");
  assert.equal(answer.status, 201);
  assert.deepEqual(answer.admin, { id: admin.id, name: "admin" });

  const { data } = await u.messages();
  assert.deepEqual(data.map((m) => [m.sender, m.body]), [["user", sent.data.body], ["admin", "Siap, ada apa?"]]);
  assert.deepEqual(Object.keys(data[1]).sort(), ["body", "created_at", "id", "sender"]); // identitas admin tidak ikut
  const seen = await asAdmin("GET", `/${u.id}/messages`);
  assert.deepEqual(seen.data.map((m) => m.id), data.map((m) => m.id));
  assert.equal(seen.user.id, u.id);
});

test("isi pesan divalidasi di kedua sisi", async () => {
  const u = await newUser("validasi");
  const bad = [
    [undefined, /Pesan wajib diisi/], [null, /Pesan wajib diisi/], ["", /Pesan wajib diisi/], [" \n\t ", /Pesan wajib diisi/], ["\u200b\u200d", /Pesan wajib diisi/],
    ["\u0000", /Pesan wajib diisi/], ["a".repeat(1001), /Pesan maksimal 1000 karakter/], [123, /Pesan harus berupa teks/], [["x"], /Pesan harus berupa teks/], [{ a: 1 }, /Pesan harus berupa teks/],
  ];
  for (const [body, message] of bad) {
    const a = await u.send(body);
    assert.equal(a.status, 400, JSON.stringify(body));
    assert.equal(a.error.code, "VALIDATION_ERROR");
    assert.match(a.error.message, message);
    assert.equal(a.error.details[0].field, "body");
    const b = await reply(u.id, body);
    assert.equal(b.status, 400);
    assert.match(b.message, message);
  }
  assert.equal(await prisma.supportMessage.count({ where: { userId: u.id } }), 0);

  // Yang tetap diterima apa adanya, termasuk batas panjang tepat 1000.
  for (const body of ["a".repeat(1000), "🙏".repeat(500), "<script>alert(1)</script>", "'; DROP TABLE users; --", "👩‍💻", "?"]) {
    assert.equal((await u.send(body)).data?.body, body);
  }
  assert.equal((await u.send("rusak \ud83d")).status, 201); // emoji terpotong tidak membuat server error
});

test("field lain di body diabaikan: pengirim dan pemilik tidak bisa dipalsukan", async () => {
  const [u, other] = [await newUser("palsu"), await newUser("korban")];
  // fetch biasa: field ini memang tidak ada di dokumentasi.
  const res = await fetch(base + CHAT, {
    method: "POST",
    headers: { Authorization: `Bearer ${u.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ body: "hai", sender: "admin", user_id: other.id, userId: other.id }),
  });
  const r = await res.json();
  assert.equal(r.data.sender, "user");
  assert.deepEqual((await other.messages()).data, []);
  assert.equal((await u.messages()).data.length, 1);
});

test("hak akses: wajib login, dan percakapan hanya bisa dibuka admin", async () => {
  const u = await newUser("akses");
  for (const [method, body] of [["GET"], ["POST", { body: "x" }]]) {
    assert.equal((await call(null, method, CHAT, body)).status, 401);
    assert.equal((await call(adminToken, method, CHAT, body)).status, 401); // token API lama
  }
  for (const [method, path, body] of [["GET", ""], ["GET", `/${u.id}/messages`], ["POST", `/${u.id}/messages`, { body: "x" }], ["PATCH", `/${u.id}/read`, { last_id: 1 }]]) {
    assert.equal((await call(null, method, ADMIN + path, body)).status, 401);
    assert.equal((await call(u.token, method, ADMIN + path, body)).status, 403);
  }
});

test("user yang tidak ada dan ID yang salah ditolak", async () => {
  for (const [method, path, body] of [["GET", "messages"], ["POST", "messages", { body: "x" }], ["PATCH", "read", { last_id: 1 }]]) {
    assert.equal((await asAdmin(method, `/2147483647/${path}`, body)).status, 404);
    for (const id of ["abc", "0", "-1", "1.5"]) assert.equal((await asAdmin(method, `/${id}/${path}`, body)).status, 400, id);
    assert.ok([400, 404].includes((await asAdmin(method, `/99999999999/${path}`, body)).status));
  }
});

test("pesan lama diambil bertahap", async () => {
  const u = await newUser("lama");
  await prisma.supportMessage.createMany({ data: Array.from({ length: 205 }, (_, i) => ({ userId: u.id, sender: "user", body: `pesan ${i + 1}` })) });
  const first = await u.messages();
  assert.deepEqual([first.data.length, first.data[0].body, first.data.at(-1).body], [200, "pesan 6", "pesan 205"]);
  assert.deepEqual(first.meta, { limit: 200, has_more: true });
  const older = await u.messages(`?before=${first.data[0].id}`);
  assert.deepEqual(older.data.map((m) => m.body), ["pesan 1", "pesan 2", "pesan 3", "pesan 4", "pesan 5"]);
  assert.equal(older.meta.has_more, false);
  assert.deepEqual((await u.messages("?limit=5")).meta, { limit: 5, has_more: true });
  assert.equal((await asAdmin("GET", `/${u.id}/messages?limit=5&before=${first.data[0].id}`)).meta.has_more, false);
  for (const q of ["?limit=0", "?limit=201", "?limit=abc", "?before=0", "?before=-1", "?before=abc", "?before=99999999999"]) {
    assert.equal((await u.messages(q)).status, 400, q);
    assert.equal((await asAdmin("GET", `/${u.id}/messages${q}`)).status, 400, q);
  }
});

test("belum dibaca: daftar percakapan, filter, pencarian, dan tanda dibaca", async () => {
  const [a, b] = [await newUser("sari"), await newUser("tono")];
  await a.send("satu");
  const second = (await a.send("dua")).data;
  await b.send("tiga");
  await a.send("empat");

  const { data, meta } = await asAdmin("GET", "");
  assert.deepEqual(data.slice(0, 2).map((c) => [c.user.id, c.unread, c.last_message.body]), [[a.id, 3, "empat"], [b.id, 1, "tiga"]]);
  const one = await asAdmin("GET", "?per_page=1&page=2");
  assert.deepEqual([one.data.length, one.data[0].user.id, one.meta.total], [1, b.id, meta.total]);

  // Hanya sampai pesan yang tampil di layar; yang masuk sesudahnya tetap belum dibaca.
  assert.equal((await asAdmin("PATCH", `/${a.id}/read`, { last_id: second.id })).status, 200);
  const find = async (query) => (await asAdmin("GET", query)).data;
  assert.deepEqual((await find("?q=sari@chat")).map((c) => [c.user.id, c.unread]), [[a.id, 1]]);
  assert.equal((await find("?q=tono@chat"))[0].unread, 1); // milik user lain tidak ikut
  await asAdmin("PATCH", `/${a.id}/read`, { last_id: 2_147_483_647 });
  assert.deepEqual(await find("?q=sari@chat&status=unread"), []);
  assert.equal((await find("?q=sari@chat")).length, 1);
  assert.equal((await asAdmin("GET", "")).meta.unread, meta.unread - 1);

  // Balasan admin tidak dihitung belum dibaca.
  await reply(b.id, "balasan");
  const [chat] = await find("?q=tono@chat&status=unread");
  assert.deepEqual([chat.unread, chat.last_message.sender], [1, "admin"]);

  for (const body of [{}, { last_id: 0 }, { last_id: "1" }, { last_id: 1.5 }, { last_id: 99999999999 }]) {
    assert.equal((await asAdmin("PATCH", `/${a.id}/read`, body)).status, 400, JSON.stringify(body));
  }
  assert.equal((await asAdmin("GET", "?status=lain")).status, 400);
});

test("notifikasi balasan: satu saja sampai chat dibuka, lalu bisa muncul lagi", async () => {
  const u = await newUser("kabar");
  await u.send("halo");
  await reply(u.id, "satu");
  await reply(u.id, "dua");
  let list = await u.notices();
  assert.deepEqual(list.map((n) => [n.title, n.read_at]), [["Balasan dari admin", null]]);
  await u.messages();
  assert.ok((await u.notices())[0].read_at);
  await reply(u.id, "tiga");
  list = await u.notices();
  assert.deepEqual([list.length, list[0].read_at], [2, null]);
});

test("pesan yang dikirim bersamaan semuanya tersimpan", async () => {
  const u = await newUser("ramai");
  const sent = await Promise.all(Array.from({ length: 10 }, (_, i) => (i % 2 ? reply(u.id, `a${i}`) : u.send(`u${i}`))));
  assert.ok(sent.every((r) => r.status === 201));
  const ids = (await u.messages()).data.map((m) => m.id);
  assert.equal(new Set(ids).size, 10);
  assert.deepEqual(ids, [...ids].sort((x, y) => x - y));
});

test("akun admin dihapus: balasannya tetap ada; akun user dihapus: chatnya ikut terhapus", async () => {
  const u = await newUser("hapus");
  const old = await make("admin-lama", { role: "admin" });
  await prisma.supportMessage.create({ data: { userId: u.id, adminId: old.id, sender: "admin", body: "dari admin lama" } });
  await prisma.user.delete({ where: { id: old.id } });
  const [m] = (await asAdmin("GET", `/${u.id}/messages`)).data;
  assert.deepEqual([m.body, m.admin], ["dari admin lama", null]);
  await prisma.user.delete({ where: { id: u.id } });
  assert.equal(await prisma.supportMessage.count({ where: { userId: u.id } }), 0);
});
