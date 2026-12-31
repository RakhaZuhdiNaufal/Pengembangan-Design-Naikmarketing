import { expect, test } from "vitest";
import { deviceName } from "./device.js";

test("nama perangkat dibaca dari user agent", () => {
  const chrome = "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0";
  expect(deviceName(`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${chrome} Safari/537.36`)).toBe("Chrome di Windows");
  expect(deviceName(`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${chrome} Safari/537.36 Edg/159.0`)).toBe("Edge di Windows");
  expect(deviceName(`Mozilla/5.0 (Linux; Android 10; K) ${chrome} Mobile Safari/537.36`)).toBe("Chrome di Android");
  expect(deviceName("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1")).toBe("Safari di iPhone");
  expect(deviceName("")).toBe("Perangkat tidak dikenal");
  expect(deviceName(null)).toBe("Perangkat tidak dikenal");
});
