import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { HevyClient } from "../dist/api.js";
import { readConfig, writeConfig } from "../dist/config.js";
import {
  formatWorkoutDuration,
  getExerciseMuscleGroup,
  getExerciseTitle,
  getList,
} from "../dist/helpers.js";

test("HevyClient defaults to api.hevyapp.com/v1 and sends api-key header", async () => {
  let capturedUrl = "";
  let capturedApiKey = "";
  let capturedSignal;

  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    capturedUrl = String(url);
    capturedApiKey = init?.headers?.["api-key"] ?? "";
    capturedSignal = init?.signal;
    return new Response(JSON.stringify({ workout_count: 42 }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };

  try {
    const client = new HevyClient({ apiKey: "test-key-123" });
    const res = await client.get("/workouts/count");
    assert.deepEqual(res, { workout_count: 42 });
    assert.equal(capturedUrl, "https://api.hevyapp.com/v1/workouts/count");
    assert.equal(capturedApiKey, "test-key-123");
    assert.ok(capturedSignal instanceof AbortSignal);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("HevyClient handles non-JSON error bodies cleanly", async () => {
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response("Upstream gateway error", {
      status: 502,
      statusText: "Bad Gateway",
      headers: { "content-type": "text/plain" },
    });

  try {
    const client = new HevyClient({ apiKey: "test-key-123" });
    await assert.rejects(
      () => client.get("/exercise_templates"),
      /Hevy API error 502: Upstream gateway error/
    );
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("writeConfig restricts directory to 0700 and file to 0600", async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "hevy-cli-test-"));
  const cfgDir = path.join(tmp, "config-dir");
  const prev = process.env.HEVY_CONFIG_DIR;
  process.env.HEVY_CONFIG_DIR = cfgDir;

  try {
    await writeConfig({ apiKey: "secret-uuid-key" });
    const loaded = await readConfig();
    assert.equal(loaded.apiKey, "secret-uuid-key");

    const dirStat = await fs.stat(cfgDir);
    const fileStat = await fs.stat(path.join(cfgDir, "config.json"));
    assert.equal(dirStat.mode & 0o777, 0o700);
    assert.equal(fileStat.mode & 0o777, 0o600);
  } finally {
    if (prev === undefined) {
      delete process.env.HEVY_CONFIG_DIR;
    } else {
      process.env.HEVY_CONFIG_DIR = prev;
    }
    await fs.rm(tmp, { recursive: true, force: true });
  }
});

test("helpers handle Hevy exercise_templates and workout timestamps", () => {
  const templates = getList({
    page: 1,
    page_count: 1,
    exercise_templates: [
      { id: "ex-1", title: "Bench Press", primary_muscle_group: "chest" },
    ],
  });
  assert.equal(templates.length, 1);
  assert.equal(getExerciseTitle(templates[0]), "Bench Press");
  assert.equal(getExerciseMuscleGroup(templates[0]), "chest");

  assert.equal(
    formatWorkoutDuration({
      start_time: "2026-01-10T10:00:00Z",
      end_time: "2026-01-10T11:15:00Z",
    }),
    "1h 15m"
  );
  assert.equal(
    formatWorkoutDuration({
      start_time: "2026-01-10T10:00:00Z",
      end_time: "2026-01-10T10:45:00Z",
    }),
    "45m"
  );
  assert.equal(formatWorkoutDuration({}), "—");
});

test("auth show --json masks API key unless --reveal is passed", () => {
  const cliPath = path.resolve("dist/index.js");
  const env = { ...process.env, HEVY_API_KEY: "12345678-abcd-efgh-ijkl-999999999999" };

  const maskedOut = execFileSync(process.execPath, [cliPath, "--json", "auth", "show"], {
    env,
    encoding: "utf8",
  });
  const maskedJson = JSON.parse(maskedOut);
  assert.equal(maskedJson.apiKey, undefined);
  assert.equal(maskedJson.source, "env");
  assert.ok(!maskedOut.includes("12345678-abcd-efgh-ijkl-999999999999"));

  const revealedOut = execFileSync(
    process.execPath,
    [cliPath, "--json", "auth", "show", "--reveal"],
    { env, encoding: "utf8" }
  );
  const revealedJson = JSON.parse(revealedOut);
  assert.equal(revealedJson.apiKey, "12345678-abcd-efgh-ijkl-999999999999");
});
