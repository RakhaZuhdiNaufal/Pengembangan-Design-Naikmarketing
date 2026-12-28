// Notifikasi di dalam aplikasi. Kirim `tx` supaya ikut batal kalau transaksinya batal.
export const notify = (db, userId, type, title, body) => db.notification.create({ data: { userId, type, title, body } });
