import { Router } from "express";
import { ah } from "../../lib/errors.js";
import { parse } from "../../lib/validate.js";
import { limiter } from "../../middleware/rateLimit.js";
import { clearReplyNotice, listMessages, messageInput, messagePaging, sendFromUser } from "../../services/support.js";

const r = Router();
const publicMessage = (m) => ({ id: m.id, sender: m.sender, body: m.body, created_at: m.createdAt });

r.get(
  "/support/messages",
  ah(async (req, res) => {
    const q = parse(messagePaging, req.query);
    // Notifikasi ditutup sebelum pesan diambil, supaya balasan yang masuk di antaranya tetap diberitahukan.
    await clearReplyNotice(req.user.id);
    const { rows, meta } = await listMessages(req.user.id, q);
    res.json({ data: rows.map(publicMessage), meta });
  }),
);

r.post(
  "/support/messages",
  limiter(20),
  ah(async (req, res) => {
    const { body } = parse(messageInput, req.body);
    res.status(201).json({ data: publicMessage(await sendFromUser(req.user.id, body)) });
  }),
);

export default r;
