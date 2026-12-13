import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const source = readFileSync(resolve("src/components/site-shell.tsx"), "utf8");
const plusLinkCount = source.split('to="/plus"').length - 1;

assert.equal(
  plusLinkCount,
  3,
  "Nextdoor Plus must remain linked from desktop navigation, mobile navigation, and footer Explore.",
);

const desktopStart = source.indexOf('<nav className="desktop-nav');
const desktopEnd = source.indexOf("</nav>", desktopStart);
const sheetStart = source.indexOf("<SheetContent");
const sheetEnd = source.indexOf("</SheetContent>", sheetStart);
const footerStart = source.indexOf("<h3>Explore</h3>");
const footerEnd = source.indexOf("</div>", footerStart);

assert.ok(desktopStart >= 0 && desktopEnd > desktopStart, "Desktop navigation block must exist.");
assert.ok(source.slice(desktopStart, desktopEnd).includes('to="/plus"'), "Desktop navigation must link to Nextdoor Plus.");
assert.ok(sheetStart >= 0 && sheetEnd > sheetStart, "Mobile navigation sheet must exist.");
assert.ok(
  source.slice(sheetStart, sheetEnd).includes('to="/plus" onClick={() => setOpen(false)}'),
  "Mobile Plus navigation must close the sheet after selection.",
);
assert.ok(footerStart >= 0 && footerEnd > footerStart, "Footer Explore block must exist.");
assert.ok(source.slice(footerStart, footerEnd).includes('to="/plus"'), "Footer Explore must link to Nextdoor Plus.");

assert.ok(source.includes("Get a Free Quote"), "The existing public quote CTA must remain present.");
assert.ok(source.includes("NEXTDOOR ADS home"), "The existing public brand/home link must remain present.");
assert.ok(source.includes("whatsapp-float"), "The shared WhatsApp contact action must remain present.");
assert.ok(source.includes("whatsapp-brand-mark"), "The branded WhatsApp SVG must remain present.");

console.log("Nextdoor Plus public-shell integration checks passed (desktop, mobile, footer, quote CTA, brand link and WhatsApp action).");
