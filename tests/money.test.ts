import test from "node:test";
import assert from "node:assert/strict";
import {
  formatMinor,
  minorToEditableInput,
  normalizeCurrencyCode,
  parseMajorToMinor,
} from "@/lib/money";

test("parseMajorToMinor parses exact 2-decimal amounts without floating-point drift", () => {
  assert.equal(parseMajorToMinor("19.99", "USD"), 1999);
  assert.equal(parseMajorToMinor("0.1", "MXN"), 10);
  assert.equal(parseMajorToMinor("1,250.50", "MXN"), 125050);
  assert.equal(parseMajorToMinor("-350.25", "MXN"), -35025);
  assert.equal(parseMajorToMinor("0", "USD"), 0);
  assert.equal(parseMajorToMinor("-0.00", "USD"), 0);
});

test("parseMajorToMinor handles 0-decimal currencies and rejects excess precision", () => {
  assert.equal(parseMajorToMinor("1500", "JPY"), 1500);
  assert.equal(parseMajorToMinor("1500.5", "JPY"), null);
  assert.equal(parseMajorToMinor("12.345", "USD"), null);
  assert.equal(parseMajorToMinor("abc", "USD"), null);
  assert.equal(parseMajorToMinor("", "USD"), null);
});

test("minorToEditableInput converts integer minor units to exact decimal strings", () => {
  assert.equal(minorToEditableInput(12550, "MXN"), "125.50");
  assert.equal(minorToEditableInput(-50, "USD"), "-0.50");
  assert.equal(minorToEditableInput(0, "USD"), "0.00");
  assert.equal(minorToEditableInput(1500, "CLP"), "1500");
});

test("formatMinor and normalizeCurrencyCode format deterministically", () => {
  assert.equal(normalizeCurrencyCode(" mxn "), "MXN");
  assert.equal(normalizeCurrencyCode("UNKNOWN"), "USD");
  assert.equal(formatMinor(6996, "USD"), "$69.96");
  assert.equal(formatMinor(1500, "JPY"), "¥1,500");
});
