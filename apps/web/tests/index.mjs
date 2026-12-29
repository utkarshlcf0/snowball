import assert from "node:assert/strict";
import { test } from "node:test";
import { localDay } from "../src/modules/common/dates/index.ts";
import { calendarWeeks } from "../src/modules/home/screens/HomeScreen/components/Heatmap/calendar/index.ts";

test("Kolkata midnight changes the day independently of the browser timezone", () => {
  assert.equal(localDay(Date.parse("2026-12-31T18:29:59.999Z")), "2026-12-31");
  assert.equal(localDay(Date.parse("2026-12-31T18:30:00.000Z")), "2027-01-01");
});

test("the last 365 dates align with Monday-first labels for every possible weekday", () => {
  for (let day = 1; day <= 7; day++) {
    const today = "2026-12-0" + day;
    const weeks = calendarWeeks(today);
    assert.equal(weeks.length, 53);
    for (const week of weeks) {
      assert.equal(week.length, 7);
      week.forEach((date, index) => {
        if (date) assert.equal((new Date(date).getUTCDay() + 6) % 7, index);
      });
    }
    const dates = weeks.flat().filter(Boolean);
    assert.equal(dates.length, 365);
    assert.equal(dates.at(-1), today);
    assert.equal(new Set(dates).size, 365);
    assert.equal(Date.parse(today) - Date.parse(dates[0]), 364 * 86400000);
  }
});

test("leap day stays in the calendar without introducing a 366th cell", () => {
  const dates = calendarWeeks("2024-12-31").flat().filter(Boolean);
  assert.equal(dates[0], "2024-01-02");
  assert.ok(dates.includes("2024-02-29"));
  assert.equal(dates.length, 365);
});
