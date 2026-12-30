import { createApp } from "./app.js";
import { config, checkConfig } from "./config.js";
import { checkMail } from "./lib/mailer.js";
import { prisma } from "./lib/prisma.js";

const { errors, warnings } = checkConfig();
warnings.forEach((w) => console.warn("! " + w));
if (errors.length) {
  console.error("Konfigurasi .env belum benar:\n" + errors.map((e) => "  - " + e).join("\n"));
  process.exit(1);
}

try {
  await prisma.$connect();
} catch (e) {
  console.error("Tidak bisa terhubung ke database. Cek DATABASE_URL dan pastikan MySQL menyala.\n" + e.message);
  process.exit(1);
}

const app = createApp();
const server = app.listen(config.port, () => {
  console.log(`API jalan di http://localhost:${config.port}/api (env: ${config.env})`);
  checkMail(); // tidak ditunggu: server tetap jalan walau SMTP bermasalah
});

const stop = async () => {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
