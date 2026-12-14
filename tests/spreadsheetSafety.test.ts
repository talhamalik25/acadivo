import assert from "node:assert/strict";
import test from "node:test";
import { safeSpreadsheet } from "../src/server/services/smartReports.service";
import { literalSearch } from "../src/server/utils/search.util";

test("safeSpreadsheet neutralizes formula-leading strings", () => {
  for (const payload of ["=cmd|'/c calc'!A1", "+1+1", "-2+3", "@SUM(1)", "  =HYPERLINK(\"http://x\")"]) {
    const out = safeSpreadsheet(payload);
    assert.equal(typeof out, "string");
    assert.ok((out as string).startsWith("'"), `expected '${payload}' to be prefixed`);
  }
  assert.equal(safeSpreadsheet("Ahmed Raza"), "Ahmed Raza");
  assert.equal(safeSpreadsheet("="), "'=");
  assert.equal(safeSpreadsheet(42 as any), 42);
});

test("literalSearch escapes regex metacharacters", () => {
  assert.equal(literalSearch("Ali (Jr.)"), "Ali \\(Jr\\.\\)");
  assert.equal(literalSearch("a+b*c?"), "a\\+b\\*c\\?");
  assert.equal(literalSearch("[admin]"), "\\[admin\\]");
  assert.throws(() => literalSearch("x".repeat(201)));
  // The escaped output must match the literal text, not a regex program.
  const escaped = literalSearch("(test)");
  assert.equal(new RegExp(escaped).test("(test)"), true);
  assert.equal(new RegExp(escaped).test("test"), false);
});
