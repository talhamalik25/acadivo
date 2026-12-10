import assert from "node:assert/strict";
import test from "node:test";
import { assertLocalMongoUri, isLocalMongoUri } from "../src/server/utils/localMongoUri";

test("accepts localhost and loopback Mongo URIs used by Docker and memory-server", () => {
  assert.equal(isLocalMongoUri("mongodb://127.0.0.1:27018/acadivo_local"), true);
  assert.equal(isLocalMongoUri("mongodb://localhost:27018/acadivo_test"), true);
  assert.equal(isLocalMongoUri("mongodb://127.0.0.1:51234/acadivo"), true);
  assert.equal(isLocalMongoUri("mongodb://127.0.0.1:27018/acadivo?replicaSet=rs0"), true);
});

test("rejects remote clusters so tests never use production data", () => {
  assert.equal(isLocalMongoUri(undefined), false);
  assert.equal(isLocalMongoUri("mongodb+srv://cluster.mongodb.net/school"), false);
  assert.equal(isLocalMongoUri("mongodb://db.example.com:27017/school"), false);
  assert.throws(
    () => assertLocalMongoUri("mongodb+srv://cluster.mongodb.net/school", "run tests"),
    /localhost/,
  );
});
