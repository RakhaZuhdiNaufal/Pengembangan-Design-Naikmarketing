import { expect, test } from "vitest";
import { freshAlerts } from "./alertStore.js";

const items = [
  { id: 5, type: "payment", read_at: null },
  { id: 4, type: "generation", read_at: null },
  { id: 3, type: "generation", read_at: "2026-12-31" },
  { id: 2, type: "generation", read_at: null },
];
const ids = (state) => freshAlerts(items, { enabled: true, types: {}, lastId: 2, ...state }).map((n) => n.id);

test("hanya notifikasi baru, belum dibaca, dan jenisnya menyala yang dimunculkan", () => {
  expect(ids({})).toEqual([5, 4]);
  expect(ids({ types: { payment: false } })).toEqual([4]);
  expect(ids({ enabled: false })).toEqual([]);
  expect(ids({ lastId: null })).toEqual([]);
  expect(ids({ lastId: 5 })).toEqual([]);
});
