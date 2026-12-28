import assert from "node:assert/strict";
import { test } from "node:test";
import { categoryOf } from "../src/agent/category.ts";
import { twiceMore } from "../src/lib/retry.ts";
import { signed } from "../src/rules/credit.ts";
import { readDate, tabFor, writeDate } from "../src/rules/dates.ts";
import { isDuplicate } from "../src/rules/duplicates.ts";
import { readMoney, writeMoney } from "../src/rules/money.ts";
import { totalIsOut } from "../src/rules/total.ts";
import { vatIsOdd } from "../src/rules/vat.ts";

test("dates are day first, and a month as a word is used", () => {
  assert.equal(writeDate(readDate("03/04/2026")), "03/04/2026");
  assert.equal(tabFor(readDate("03/04/2026")), "Apr 2026");
  assert.equal(writeDate(readDate("14 April 2026")), "14/04/2026");
  assert.equal(writeDate(readDate("")), "");
});

test("months turn on the 25th", () => {
  assert.equal(tabFor(readDate("25/04/2026")), "Apr 2026");
  assert.equal(tabFor(readDate("26/04/2026")), "May 2026");
  assert.equal(tabFor(readDate("31/12/2026")), "Jan 2027");
});

test("half a penny goes up", () => {
  assert.equal(writeMoney(readMoney("1.005")), "1.01");
  assert.equal(writeMoney(readMoney("£1,204.50")), "1204.50");
  assert.equal(writeMoney(readMoney("")), "");
});

test("the total may be 2p out, not 3p", () => {
  assert.equal(totalIsOut(8645, 0, 8647), false);
  assert.equal(totalIsOut(8645, 0, 8648), true);
});

test("a credit note is negative however it is printed", () => {
  assert.equal(signed(6000, true), -6000);
  assert.equal(signed(-6000, true), -6000);
});

test("VAT is 0, 5 or 20 per cent", () => {
  assert.equal(vatIsOdd(10000, 2000), false);
  assert.equal(vatIsOdd(10000, 1750), true);
});

test("Ltd and Limited are one supplier", () => {
  const row = (supplier: string, number: string) => ["", supplier, number];
  assert.equal(isDuplicate(row("OAKFIELD PAPER LIMITED", "OP 1042"), [row("Oakfield Paper Ltd", "OP-1042")]), true);
  assert.equal(isDuplicate(row("Oakfield Paper Ltd", ""), [row("Oakfield Paper Ltd", "")]), false);
});

test("an unsure category is Other", () => {
  assert.deepEqual(categoryOf({ name: "Materials", sure: 0.55 }), { name: "Other", unsure: true });
  assert.deepEqual(categoryOf({ name: "Materials", sure: 0.7 }), { name: "Materials", unsure: false });
});

test("three goes in all", async () => {
  let goes = 0;
  await assert.rejects(twiceMore(() => { goes += 1; return Promise.reject(new Error("no")); }, 0));
  assert.equal(goes, 3);
});
