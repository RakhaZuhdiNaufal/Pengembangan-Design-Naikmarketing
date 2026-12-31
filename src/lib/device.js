// Urutan penting: Edge, Opera, dan Samsung juga menulis "Chrome", Chrome menulis "Safari", Android menulis "Linux".
const BROWSERS = [[/Edg/, "Edge"], [/OPR\//, "Opera"], [/SamsungBrowser/, "Samsung Internet"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]];
const SYSTEMS = [[/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android"], [/Windows/, "Windows"], [/Mac OS X/, "Mac"], [/Linux/, "Linux"]];
const match = (list, ua) => list.find(([pattern]) => pattern.test(ua))?.[1];

export const isPhone = (ua) => /iPhone|Android|Mobile/.test(ua ?? "");
export const deviceName = (ua) =>
  [match(BROWSERS, ua ?? ""), match(SYSTEMS, ua ?? "")].filter(Boolean).join(" di ") || "Perangkat tidak dikenal";
