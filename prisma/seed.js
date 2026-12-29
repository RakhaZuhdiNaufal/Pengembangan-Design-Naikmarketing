// Isi awal: paket harga + akun admin. Jalankan: npm run db:seed
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const products = [
    { code: "regular", name: "Design Naikmarketing - Akses Selamanya", description: "Akses penuh 12 mode, sekali bayar.", price: 99000, strikePrice: 700000 },
    { code: "reseller", name: "Design Naikmarketing - Lisensi Reseller", description: "Paket website untuk dijual ulang.", price: 290000, strikePrice: 2000000 },
  ];
  for (const p of products) {
    await prisma.product.upsert({ where: { code: p.code }, create: p, update: {} });
  }

  const email = (process.env.ADMIN_EMAIL || "admin@naikmarketing.local").toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!password) {
    console.log("ADMIN_PASSWORD kosong di .env, akun admin tidak dibuat.");
  } else {
    await prisma.user.upsert({
      where: { email },
      create: { name: "Admin", email, password: await bcrypt.hash(password, 10), role: "admin", status: "active", activatedAt: new Date(), emailVerifiedAt: new Date() },
      update: {},
    });
    console.log(`Admin siap: ${email}`);
  }
  console.log("Seed selesai.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
