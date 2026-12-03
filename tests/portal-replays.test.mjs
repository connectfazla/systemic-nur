import assert from "node:assert/strict";
import test from "node:test";
import {
  parseRecordingLinks,
  parseTitledReplays,
  youtubeWatchUrl,
} from "../lib/recordings.ts";

const first = { title: "  Opening  ", url: "https://youtu.be/abcdefghijk?t=5" };
const second = {
  title: "Questions",
  url: "https://www.youtube.com/live/lmnopqrstuv",
};

test("titled replay order, title trimming, and canonical URLs", () => {
  const { ids, titles } = parseTitledReplays([second, first]);
  assert.deepEqual(ids, ["lmnopqrstuv", "abcdefghijk"]);
  assert.deepEqual(titles, {
    abcdefghijk: "Opening",
    lmnopqrstuv: "Questions",
  });
  assert.equal(
    youtubeWatchUrl(ids[0]),
    "https://www.youtube.com/watch?v=lmnopqrstuv",
  );
});

test("clearing all recordings is explicit, incomplete or duplicate rows fail", () => {
  assert.deepEqual(parseTitledReplays([]), { ids: [], titles: {} });
  for (const value of [
    null,
    {},
    [null],
    [{ ...first, title: " " }],
    [{ ...first, title: "x".repeat(161) }],
    [{ ...first, url: "" }],
    [{ ...first, url: "https://example.com/watch?v=abcdefghijk" }],
    [
      {
        ...first,
        url: "https://youtu.be/abcdefghijk\nhttps://youtu.be/lmnopqrstuv",
      },
    ],
    [first, { ...second, url: "https://www.youtube.com/watch?v=abcdefghijk" }],
  ]) {
    assert.throws(() => parseTitledReplays(value));
  }
});

test("legacy multiline edits still ignore blank lines and deduplicate by video ID", () => {
  assert.deepEqual(
    parseRecordingLinks(
      first.url + "\n\n" + youtubeWatchUrl("abcdefghijk") + "\n" + second.url,
    ),
    ["abcdefghijk", "lmnopqrstuv"],
  );
  assert.deepEqual(parseRecordingLinks("  \n "), []);
  assert.equal(parseRecordingLinks("http://youtu.be/abcdefghijk"), null);
});
