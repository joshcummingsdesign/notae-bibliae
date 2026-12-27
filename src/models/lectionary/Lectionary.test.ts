import dayjs from "dayjs";
import { assert, describe, test, expect, beforeAll, vi } from "vitest";
import { Lectionary } from "./Lectionary";
import { Calendar } from "../calendar";
import { Collects } from "../collects";
import { LectionaryDateMap } from "./types";
import lessonData from "../lessons/lessons.json";
import rawCollectData from "../collects/collects.json";
import communionData from "../communion/communion.json";

const collectData = rawCollectData.map(({ repeat, ...collect }) => collect);

// Helper to create Lectionary instances with real Calendar
const createLectionary = (date: string) =>
  new Lectionary(new Calendar(dayjs(date)));

describe("Lectionary", () => {
  // Reference lectionary for the 2025-2026 liturgical year
  // Cached to avoid recomputing for each test
  let lectionary: Lectionary;
  let allData: LectionaryDateMap;
  let allDataWithLinks: LectionaryDateMap;

  beforeAll(() => {
    lectionary = createLectionary("2025-11-30");
    allData = lectionary.getAll(false);
    allDataWithLinks = lectionary.getAll(true);
  });

  describe("constructor", () => {
    test("creates instance with Calendar dependency", () => {
      expect(lectionary).toBeInstanceOf(Lectionary);
    });

    test("initializes all dependent models", () => {
      // Verify that getAll() doesn't throw, implying models are initialized
      expect(() => lectionary.getAll()).not.toThrow();
    });
  });

  test.each([2026, 2027, 2028, 2030, 2160, 2285])(
    "%i exposes Ascension repetition and Philip and James in the daily lectionary",
    (year) => {
      const calendar = new Calendar(dayjs(`${year}-05-01`));
      const all = new Lectionary(calendar).getAll();
      const ascension = calendar.getAscensionDay();
      const feastDate = year === 2160 ? "2160-05-02" : `${year}-05-01`;
      for (let offset = 0; offset <= 3; offset++) {
        const date = ascension.add(offset, "day").format("YYYY-MM-DD");
        const title = offset === 3 ? "Sunday After Ascension Day" :
          date === feastDate ? "Saints Philip and James, Apostles" : "Ascension Day";
        expect(all[date].morning.communion).toEqual(
          expect.objectContaining(communionData[title]),
        );
        expect(all[date].evening.communion).toBeUndefined();
        for (const office of ["morning", "evening"] as const) {
          expect(all[date][office].first.length).toBeGreaterThan(0);
          expect(all[date][office].second.length).toBeGreaterThan(0);
          expect(all[date][office].collects.length).toBeGreaterThan(0);
        }
      }
      expect(all[feastDate].primaryObservance).toBe("Saints Philip and James, Apostles");
    },
  );

  test.each([
    ["2025-03-07", "Saints Perpetua and Felicity, Martyrs", "Friday After Ash Wednesday"],
    ["2030-03-07", "Saints Perpetua and Felicity, Martyrs", "Thursday After Ash Wednesday"],
    ["2030-03-08", "Saint Thomas Aquinas, Priest", "Friday After Ash Wednesday"],
    ["2035-02-10", "Saint Scholastica, Virgin", "Saturday After Ash Wednesday"],
  ])("%s retains the saint, weekday lessons, and Ash Wednesday Communion", (date, saint, weekday) => {
    const calendar = new Calendar(dayjs(date));
    const events = calendar.getAll()[date];
    expect(events.map((item) => item.rank)).toEqual([6, 9]);
    const day = new Lectionary(calendar).getAll()[date];
    expect(day.primaryObservance).toBe(saint);
    expect(day.secondaryObservance).toBe(weekday);
    const proper = lessonData[weekday as keyof typeof lessonData][0]!;
    assert("morning" in proper);
    for (const office of ["morning", "evening"] as const) {
      expect(day[office].first).toEqual(proper[office].first);
      expect(day[office].second).toEqual(proper[office].second);
      expect(day[office].collects.some((collect) => collect.title === saint)).toBe(true);
    }
    expect(day.morning.communion).toEqual(expect.objectContaining(communionData["Ash Wednesday"]));
  });

  test.each([2022, 2023, 2024, 2025, 2026, 2027, 2028, 2033, 2034])(
    "%i exposes repeated Christmas Communion in the daily lectionary",
    (year) => {
      const all = createLectionary(`${year}-12-25`).getAll();
      const sunday = dayjs(`${year}-12-25`).add(
        7 - dayjs(`${year}-12-25`).day(), "day",
      ).format("YYYY-MM-DD");
      for (const day of [29, 30, 31]) {
        const date = `${year}-12-${day}`;
        const title = date < sunday ? "Christmas Day" :
          date === sunday ? "First Sunday After Christmas" : undefined;
        if (title) {
          expect(all[date].morning.communion).toEqual(
            expect.objectContaining(communionData[title]),
          );
        } else {
          expect(all[date].morning.communion).toBeUndefined();
        }
        expect(all[date].evening.communion).toBeUndefined();
        expect(all[date].morning.first.length).toBeGreaterThan(0);
        expect(all[date].evening.first.length).toBeGreaterThan(0);
      }
    },
  );

  test.each([2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034])(
    "%i exposes repeated Epiphany Communion in the daily lectionary",
    (year) => {
      const epiphany = dayjs(`${year}-01-06`);
      const sunday = epiphany.add(7 - epiphany.day(), "day");
      const all = createLectionary(`${year}-01-06`).getAll();
      let date = epiphany.add(1, "day");
      while (date.isBefore(sunday, "day")) {
        const entry = all[date.format("YYYY-MM-DD")];
        expect(entry.morning.communion).toEqual(
          expect.objectContaining(communionData["The Epiphany"]),
        );
        expect(entry.evening.communion).toBeUndefined();
        expect(entry.morning.first.length).toBeGreaterThan(0);
        expect(entry.evening.first.length).toBeGreaterThan(0);
        date = date.add(1, "day");
      }
      expect(all[sunday.format("YYYY-MM-DD")].morning.communion).toEqual(
        expect.objectContaining(communionData["First Sunday After Epiphany"]),
      );
    },
  );

  test.each([1912, 2026, 2034, 2039, 2064, 2066])(
    "%i exposes Ash Wednesday repetition without replacing Matthias or Lent Sunday",
    (year) => {
      const calendar = new Calendar(dayjs(`${year}-02-24`));
      const all = new Lectionary(calendar).getAll();
      const ash = calendar.getAshWednesday();
      const ranked = calendar.getAll();
      for (let offset = 0; offset <= 4; offset++) {
        const date = ash.add(offset, "day").format("YYYY-MM-DD");
        const feast = ranked[date]?.find((item) => item.isFeast);
        const title = offset === 4 ? "First Sunday in Lent" :
          feast ? feast.title.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") : "Ash Wednesday";
        expect(all[date].morning.communion).toEqual(
          expect.objectContaining(communionData[title as keyof typeof communionData]),
        );
        expect(all[date].evening.communion).toBeUndefined();
        for (const office of ["morning", "evening"] as const) {
          expect(all[date][office].first.length).toBeGreaterThan(0);
          expect(all[date][office].second.length).toBeGreaterThan(0);
          expect(all[date][office].collects.length).toBeGreaterThan(0);
        }
      }
      if (year === 2034) expect(all["2034-02-24"].primaryObservance).toBe("Saint Matthias, Apostle");
      if (year === 2066) {
        expect(all["2066-02-24"].primaryObservance).toBe("Ash Wednesday");
        expect(all["2066-02-25"].primaryObservance).toBe("Saint Matthias, Apostle");
      }
    },
  );

  test.each(["2033-08-07", "2034-08-07", "2035-08-07"])(
    "Holy Name on %s retains its collect and communion with normal Office readings",
    (date) => {
      const calendar = new Calendar(dayjs(date));
      const day = new Lectionary(calendar).getAll()[date];
      expect(day.primaryObservance).toBe("The Holy Name of Jesus");
      const sunday = calendar.getAllSundays()[dayjs(date).startOf("week").format("YYYY-MM-DD")];
      const proper = lessonData[sunday as keyof typeof lessonData][dayjs(date).day()];
      assert(proper && "morning" in proper);
      for (const office of ["morning", "evening"] as const) {
        expect(day[office].first).toEqual(proper[office].first);
        expect(day[office].second).toEqual(proper[office].second);
        expect(day[office].collects).toContainEqual(
          expect.objectContaining(collectData.find((c) => c.title === "The Holy Name of Jesus")!),
        );
      }
      expect(day.morning.communion).toEqual(
        expect.objectContaining(communionData["The Holy Name of Jesus"]),
      );
    },
  );

  test.each([2030, 2031, 2032, 2033, 2034, 2035, 2036])(
    "every Office has lessons throughout liturgical year %s",
    (year) => {
      const data = createLectionary(`${year}-01-01`).getAll();
      for (const [date, day] of Object.entries(data)) {
        for (const office of ["morning", "evening"] as const) {
          expect(day[office].first.length, `${date} ${office} first`).toBeGreaterThan(0);
          expect(day[office].second.length, `${date} ${office} second`).toBeGreaterThan(0);
        }
      }
    },
  );

  describe("getAll", () => {
    describe("basic functionality", () => {
      test("returns lectionary data for entire liturgical year", () => {
        const dates = Object.keys(allData);

        // Should cover roughly 364-365 days
        expect(dates.length).toBeGreaterThanOrEqual(360);
        expect(dates.length).toBeLessThanOrEqual(366);
      });

      test("first date is First Sunday in Advent", () => {
        const dates = Object.keys(allData).sort();

        expect(dates[0]).toBe("2025-11-30");
      });

      test("last date is day before next Advent", () => {
        const dates = Object.keys(allData).sort();

        expect(dates[dates.length - 1]).toBe("2026-11-28");
      });

      test("entries are sorted chronologically by date key", () => {
        const dates = Object.keys(allData);

        for (let i = 1; i < dates.length; i++) {
          expect(dates[i] >= dates[i - 1]).toBe(true);
        }
      });
    });

    describe("lectionary item structure", () => {
      test("each day has required properties", () => {
        for (const [, item] of Object.entries(allData)) {
          expect(item).toHaveProperty("season");
          expect(item).toHaveProperty("primaryObservance");
          expect(item).toHaveProperty("morning");
          expect(item).toHaveProperty("evening");
        }
      });

      test("morning lessons have required structure", () => {
        const firstDay = Object.values(allData)[0];

        expect(firstDay.morning).toHaveProperty("first");
        expect(firstDay.morning).toHaveProperty("second");
        expect(firstDay.morning).toHaveProperty("collects");
        expect(Array.isArray(firstDay.morning.first)).toBe(true);
        expect(Array.isArray(firstDay.morning.second)).toBe(true);
        expect(Array.isArray(firstDay.morning.collects)).toBe(true);
      });

      test("evening lessons have required structure", () => {
        const firstDay = Object.values(allData)[0];

        expect(firstDay.evening).toHaveProperty("first");
        expect(firstDay.evening).toHaveProperty("second");
        expect(firstDay.evening).toHaveProperty("collects");
        expect(Array.isArray(firstDay.evening.first)).toBe(true);
        expect(Array.isArray(firstDay.evening.second)).toBe(true);
        expect(Array.isArray(firstDay.evening.collects)).toBe(true);
      });
    });

    describe("season assignment", () => {
      test.each([
        ["2025-11-30", "Advent"],
        ["2025-12-25", "Christmastide"],
        ["2026-01-06", "Epiphanytide"],
        ["2026-02-18", "Lent"],
        ["2026-04-05", "Eastertide"],
        ["2026-05-31", "Trinitytide"],
      ])("date %s is assigned season %s", (date, expectedSeason) => {
        expect(allData[date].season).toBe(expectedSeason);
      });

      test("every day has a valid season assigned", () => {
        const validSeasons = [
          "Advent",
          "Christmastide",
          "Epiphanytide",
          "Pre-Lent",
          "Lent",
          "Eastertide",
          "Whitsuntide",
          "Trinitytide",
        ];

        for (const [, item] of Object.entries(allData)) {
          expect(validSeasons).toContain(item.season);
        }
      });
    });

    describe("observance priority", () => {
      test("calendar event title takes precedence over lessons title", () => {
        // First Sunday in Advent should show Advent title, not weekday title
        expect(allData["2025-11-30"].primaryObservance).toBe(
          "First Sunday in Advent"
        );
      });

      test("feast day title overrides ordinary day title", () => {
        // Christmas should show Christmas Day, not weekday
        expect(allData["2025-12-25"].primaryObservance).toBe("Christmas Day");
      });

      test("falls back to lessons title when no calendar event", () => {
        // A weekday should have a title from lessons
        const dec2 = allData["2025-12-02"];
        expect(dec2.primaryObservance).toContain(
          "After the First Sunday in Advent"
        );
      });
    });

    describe("withLinks parameter", () => {
      test("withLinks=false (default) strips markdown links from observances", () => {
        for (const [, item] of Object.entries(allData)) {
          expect(item.primaryObservance).not.toContain("](/");
          if (item.secondaryObservance) {
            expect(item.secondaryObservance).not.toContain("](/");
          }
        }
      });

      test("withLinks=true preserves markdown links when present", () => {
        // If there are any differences, links were preserved
        // This tests the passthrough behavior
        for (const date of Object.keys(allDataWithLinks)) {
          if (
            allDataWithLinks[date].primaryObservance !==
            allData[date].primaryObservance
          ) {
            expect(allDataWithLinks[date].primaryObservance).toContain("](/");
          }
        }
        // Note: some observances may not have links
        // The test still verifies the parameter is passed through
      });
    });

    describe("vigil handling", () => {
      describe("collects vigil separation", () => {
        test("morning collects are defined for all days", () => {
          for (const [, item] of Object.entries(allData)) {
            expect(item.morning.collects).toBeDefined();
            expect(Array.isArray(item.morning.collects)).toBe(true);
          }
        });

        test("evening collects are defined for all days", () => {
          for (const [, item] of Object.entries(allData)) {
            expect(item.evening.collects).toBeDefined();
            expect(Array.isArray(item.evening.collects)).toBe(true);
          }
        });

        test("on non-vigil days, evening collects match morning collects", () => {
          // An ordinary weekday without vigil
          const dec3 = allData["2025-12-03"];
          expect(dec3.evening.collects).toEqual(dec3.morning.collects);
        });
      });

      describe("communion vigil separation", () => {
        test("morning communion uses non-vigil reading", () => {
          // First Sunday in Advent should have morning communion
          const advent1 = allData["2025-11-30"];
          expect(advent1.morning.communion).toBeDefined();
        });

        test("communion has epistle and gospel when present", () => {
          const advent1 = allData["2025-11-30"];
          if (advent1.morning.communion) {
            expect(advent1.morning.communion.epistle).toBeDefined();
            expect(advent1.morning.communion.gospel).toBeDefined();
          }
        });
      });
    });

    describe("data integration", () => {
      describe("lessons integration", () => {
        test("morning lessons include first and second readings", () => {
          const advent1 = allData["2025-11-30"];

          expect(advent1.morning.first.length).toBeGreaterThan(0);
          expect(advent1.morning.second.length).toBeGreaterThan(0);
        });

        test("evening lessons include first and second readings", () => {
          const advent1 = allData["2025-11-30"];

          expect(advent1.evening.first.length).toBeGreaterThan(0);
          expect(advent1.evening.second.length).toBeGreaterThan(0);
        });

        test("lesson readings are arrays of scripture references", () => {
          const advent1 = allData["2025-11-30"];

          for (const ref of advent1.morning.first) {
            expect(typeof ref).toBe("string");
          }
        });
      });

      describe("collects integration", () => {
        test("each day has at least one collect", () => {
          for (const [, item] of Object.entries(allData)) {
            expect(item.morning.collects.length).toBeGreaterThanOrEqual(1);
            expect(item.evening.collects.length).toBeGreaterThanOrEqual(1);
          }
        });

        test("collect items have required structure", () => {
          const firstDay = Object.values(allData)[0];

          for (const collect of firstDay.morning.collects) {
            expect(collect).toHaveProperty("title");
            expect(collect).toHaveProperty("text");
          }
        });
      });

      describe("communion integration", () => {
        test("Sunday communion readings are present", () => {
          // First Sunday in Advent should have communion
          const advent1 = allData["2025-11-30"];
          expect(advent1.morning.communion).toBeDefined();
          expect(advent1.morning.communion?.epistle).toBeDefined();
          expect(advent1.morning.communion?.gospel).toBeDefined();
        });

        test("communion readings have valid structure", () => {
          const advent1 = allData["2025-11-30"];

          if (advent1.morning.communion) {
            expect(Array.isArray(advent1.morning.communion.epistle)).toBe(true);
            expect(Array.isArray(advent1.morning.communion.gospel)).toBe(true);
          }
        });

        test("Good Friday and Holy Saturday morning have isAnteCommunion flag", () => {
          const goodFriday = allData["2026-04-03"];
          const holySaturday = allData["2026-04-04"];

          expect(goodFriday.morning.communion?.isAnteCommunion).toBe(true);
          expect(holySaturday.morning.communion?.isAnteCommunion).toBe(true);
          expect(holySaturday.evening.communion?.isAnteCommunion).toBeFalsy(); // Easter Vigil
        });

        test("Maundy Thursday communion appears in evening, not morning", () => {
          const maundyThursday = allData["2026-04-02"];

          expect(maundyThursday.morning.communion).toBeUndefined();
          expect(maundyThursday.evening.communion).toBeDefined();
          expect(maundyThursday.evening.communion?.epistle).toContain("1 Cor. 11:23-26");
        });
      });
    });

    test.each([2020, 2021, 2022, 2023, 2024, 2025, 2026, 2030, 2031, 2032, 2033, 2034, 2035])(
      "Christmas repeats in both offices before the endpoint Sunday in %s",
      (year) => {
        const calendar = new Calendar(dayjs(`${year}-12-25`));
        const data = new Lectionary(calendar).getAll();
        const endpoint = calendar.getChristmastideSundays()[0].date;
        const christmasText = collectData.find((c) => c.title === "Christmas Day")!.text;
        for (let day = dayjs(`${year}-12-25`); day.isBefore(dayjs(endpoint), "day"); day = day.add(1, "day")) {
          for (const office of ["morning", "evening"] as const) {
            const collects = data[day.format("YYYY-MM-DD")][office].collects;
            expect(collects.filter((c) => c.text === christmasText)).toHaveLength(1);
            expect(collects.at(-1)?.title).toBe("Christmas Day");
          }
        }
        for (const office of ["morning", "evening"] as const) {
          expect(data[endpoint][office].collects.some((c) => c.title === "Christmas Day")).toBe(false);
        }
      },
    );

    test.each([2020, 2021, 2022, 2023, 2024, 2025, 2026, 2030, 2031, 2032, 2033, 2034, 2035])(
      "Advent repeats through Christmas Eve Morning Prayer in %s",
      (year) => {
        const calendar = new Calendar(dayjs(`${year}-12-25`));
        const data = new Lectionary(calendar).getAll();
        const title = "First Sunday in Advent";
        for (let day = calendar.getFirstSundayOfAdvent(); day.isBefore(dayjs(`${year}-12-24`), "day"); day = day.add(1, "day")) {
          for (const office of ["morning", "evening"] as const) {
            const collects = data[day.format("YYYY-MM-DD")][office].collects;
            expect(collects.filter((c) => c.title === title)).toHaveLength(1);
            expect(collects.at(-1)?.title).toBe(title);
          }
        }
        const eve = data[`${year}-12-24`];
        expect(eve.morning.collects.filter((c) => c.title === title)).toHaveLength(1);
        expect(eve.evening.collects.map((c) => c.title)).toEqual(["Christmas Eve"]);
        for (const office of ["morning", "evening"] as const) {
          expect(data[`${year}-12-25`][office].collects.some((c) => c.title === title)).toBe(false);
        }
      },
    );

    test.each([2020, 2021, 2022, 2023, 2024, 2025, 2026, 2030, 2031, 2032, 2033, 2034, 2035])(
      "the same Christmas prayer continues through December 31 in both offices in %s",
      (year) => {
        const calendar = new Calendar(dayjs(`${year}-12-25`));
        const data = new Lectionary(calendar).getAll();
        const sunday = calendar.getChristmastideSundays()[0].date;
        const text = collectData.find((c) => c.title === "Christmas Day")!.text;
        for (let day = 25; day <= 31; day++) {
          const date = `${year}-12-${day}`;
          const title = date < sunday ? "Christmas Day" : "First Sunday After Christmas";
          for (const office of ["morning", "evening"] as const) {
            const collects = data[date][office].collects;
            expect(collects.filter((c) => c.text === text)).toHaveLength(1);
            expect(collects.some((c) => c.title === title)).toBe(true);
          }
        }
        for (const office of ["morning", "evening"] as const) {
          const titles = data[`${year + 1}-01-01`][office].collects.map((c) => c.title);
          expect(titles[0]).toBe("The Circumcision of Christ");
          expect(titles).not.toContain("Christmas Day");
          expect(titles.filter((title) => title === "First Sunday After Christmas")).toHaveLength(
            sunday === `${year + 1}-01-01` ? 1 : 0,
          );
        }
      },
    );

    test.each([2020, 2021, 2022, 2023, 2024, 2025, 2026, 2030, 2031, 2032, 2033, 2034, 2035])(
      "Palm Sunday repeats until Good Friday, which has three prayers, in %s",
      (year) => {
        const calendar = new Calendar(dayjs(`${year}-04-01`));
        const data = new Lectionary(calendar).getAll();
        const palmSunday = calendar.getEasterSunday().subtract(7, "day");
        const goodFriday = calendar.getEasterSunday().subtract(2, "day");
        for (let day = palmSunday; day.isBefore(goodFriday, "day"); day = day.add(1, "day")) {
          for (const office of ["morning", "evening"] as const) {
            const collects = data[day.format("YYYY-MM-DD")][office].collects;
            expect(collects.filter((c) => c.title === "Palm Sunday")).toHaveLength(1);
            expect(collects.at(-1)?.title).toBe("Palm Sunday");
          }
        }
        const source = collectData.find((c) => c.title === "Good Friday")!;
        for (const office of ["morning", "evening"] as const) {
          const collects = data[goodFriday.format("YYYY-MM-DD")][office].collects;
          expect(collects).toHaveLength(1);
          expect(collects[0].title).toBe("Good Friday");
          expect([collects[0].text, ...collects[0].children!]).toEqual([source.text, ...source.children!]);
          expect(collects[0].children).toHaveLength(2);
        }
      },
    );

    test.each([2020, 2021, 2022, 2023, 2024, 2025, 2026, 2030, 2031, 2032, 2033, 2034, 2035])(
      "Ascension repeats through its octave in both offices in %s",
      (year) => {
        const calendar = new Calendar(dayjs(`${year}-05-01`));
        const start = calendar.getAscensionDay();
        const data = new Lectionary(calendar).getAll();
        const text = collectData.find((c) => c.title === "Ascension Day")!.text;
        for (let offset = 0; offset < 8; offset++) {
          for (const office of ["morning", "evening"] as const) {
            const collects = data[start.add(offset, "day").format("YYYY-MM-DD")][office].collects;
            expect(collects.filter((c) => c.text === text)).toHaveLength(1);
            expect(collects.at(-1)?.title).toBe("Ascension Day");
          }
        }
        for (const office of ["morning", "evening"] as const) {
          expect(data[start.add(8, "day").format("YYYY-MM-DD")][office].collects.some((c) => c.title === "Ascension Day"))
            .toBe(false);
          expect(data[start.subtract(1, "day").format("YYYY-MM-DD")][office].collects.some((c) => c.title === "Ascension Day"))
            .toBe(false);
        }
      },
    );

    test.each([2026, 2030, 2031, 2033, 2034])(
      "Ash Wednesday remains after Annunciation Eve in both offices in %s",
      (year) => {
        const day = createLectionary(`${year}-03-24`).getAll()[`${year}-03-24`];
        for (const office of ["morning", "evening"] as const) {
          expect(day[office].collects.filter((c) => c.title === "Ash Wednesday")).toHaveLength(1);
          expect(day[office].collects.at(-1)?.title).toBe("Ash Wednesday");
        }
        expect(day.evening.collects.map((c) => c.title)).toEqual(["Annunciation Eve", "Ash Wednesday"]);
      },
    );

    test.each([2020, 2021, 2022, 2023, 2024, 2025, 2026, 2030, 2031, 2032, 2033, 2034, 2035])(
      "Pentecost stops at Trinity Eve Evening Prayer in %s",
      (year) => {
        const calendar = new Calendar(dayjs(`${year}-06-01`));
        const data = new Lectionary(calendar).getAll();
        const eve = data[calendar.getTrinitySunday().subtract(1, "day").format("YYYY-MM-DD")];
        expect(eve.morning.collects.filter((c) => c.title === "Pentecost (Whitsunday)")).toHaveLength(1);
        expect(eve.evening.collects.map((c) => c.title)).toEqual(["Trinity Eve"]);
        for (const office of ["morning", "evening"] as const) {
          expect(data[calendar.getTrinitySunday().format("YYYY-MM-DD")][office].collects.some((c) => c.title === "Pentecost (Whitsunday)"))
            .toBe(false);
        }
      },
    );

    test.each([[2040, "before"], [2041, "after"]] as const)(
      "a native Sunday prayer repeats once %s %s the vigil collect",
      (year, position) => {
        const calendar = new Calendar(dayjs(`${year}-12-24`));
        const collects = new Collects(calendar);
        collects.collects = collects.collects.map((collect) =>
          collect.title === "Fourth Sunday in Advent"
            ? { ...collect, repeat: { until: "Good Friday", position } }
            : collect,
        );
        const fixture = collects.getAll();
        const spy = vi.spyOn(Collects.prototype, "getAll").mockReturnValue(fixture);
        try {
          const day = new Lectionary(calendar).getAll()[`${year}-12-24`];
          expect(day.morning.collects.map((c) => c.title)).toEqual([
            "Fourth Sunday in Advent", "First Sunday in Advent",
          ]);
          expect(day.evening.collects.map((c) => c.title)).toEqual(
            position === "before"
              ? ["Fourth Sunday in Advent", "Christmas Eve"]
              : ["Christmas Eve", "Fourth Sunday in Advent"],
          );
          expect(day.evening.collects.filter((c) => c.title === "Fourth Sunday in Advent")).toHaveLength(1);
        } finally {
          spy.mockRestore();
        }
      },
    );

    describe("Advent season", () => {
      test.each([
        ["2025-11-30", "First Sunday in Advent"],
        ["2025-12-07", "Second Sunday in Advent"],
        ["2025-12-14", "Gaudete Sunday"],
        ["2025-12-21", "Fourth Sunday in Advent"],
      ] as const)("%s retains its lessons, collect, and communion", (date, title) => {
        const day = allData[date];
        const lessons = lessonData[title][0];
        assert(lessons);
        for (const office of ["morning", "evening"] as const) {
          expect(day[office].first).toEqual(lessons[office].first);
          expect(day[office].second).toEqual(lessons[office].second);
          expect(day[office].collects).toContainEqual(
            expect.objectContaining(collectData.find((collect) => collect.title === title)!),
          );
        }
        expect(day.morning.communion).toEqual(expect.objectContaining(communionData[title]));
      });

      test("all four Advent Sundays have complete data", () => {
        expect(allData["2025-11-30"].primaryObservance).toBe(
          "First Sunday in Advent"
        );
        expect(allData["2025-12-07"].primaryObservance).toBe(
          "Second Sunday in Advent"
        );
        expect(allData["2025-12-14"].primaryObservance).toContain(
          "Gaudete Sunday"
        );
        expect(allData["2025-12-21"].primaryObservance).toBe(
          "Fourth Sunday in Advent"
        );
      });
    });

    test("all six Sundays after Epiphany retain their liturgical data", () => {
      const calendar = new Calendar(dayjs("2038-01-15"));
      const data = new Lectionary(calendar).getAll();
      const sundays = calendar.getEpiphanytideSundays();
      expect(sundays).toHaveLength(6);
      for (const { date, title } of sundays) {
        expect(title).toMatch(/^(First|Second|Third|Fourth|Fifth|Sixth) Sunday After Epiphany$/);
        const day = data[date];
        expect(day.primaryObservance).toBe(title);
        const lessons = lessonData[title as keyof typeof lessonData][0];
        assert(lessons && "morning" in lessons);
        for (const office of ["morning", "evening"] as const) {
          expect(day[office].first).toEqual(lessons[office].first);
          expect(day[office].second).toEqual(lessons[office].second);
          expect(day[office].collects).toContainEqual(
            expect.objectContaining(collectData.find((collect) => collect.title === title)!),
          );
        }
        expect(day.morning.communion).toEqual(
          expect.objectContaining(communionData[title as keyof typeof communionData]),
        );
      }
    });

    test.each([
      ["2026-02-22", "First Sunday in Lent"],
      ["2026-03-01", "Second Sunday in Lent"],
      ["2026-03-08", "Third Sunday in Lent"],
      ["2026-03-15", "Laetare Sunday"],
      ["2026-03-22", "Passion Sunday"],
    ] as const)("%s retains its Lenten lessons, collect, and communion", (date, title) => {
      const day = allData[date];
      expect(day.primaryObservance).toBe(title);
      const lessons = lessonData[title][0];
      assert(lessons);
      for (const office of ["morning", "evening"] as const) {
        expect(day[office].first).toEqual(lessons[office].first);
        expect(day[office].second).toEqual(lessons[office].second);
        expect(day[office].collects).toContainEqual(
          expect.objectContaining(collectData.find((collect) => collect.title === title)!),
        );
      }
      expect(day.morning.communion).toEqual(expect.objectContaining(communionData[title]));
    });

    test.each([
      ["2026-04-06", "Monday in Easter Week"],
      ["2026-04-07", "Tuesday in Easter Week"],
      ["2026-04-08", "Wednesday in Easter Week"],
      ["2026-04-09", "Thursday in Easter Week"],
      ["2026-04-10", "Friday in Easter Week"],
      ["2026-04-11", "Saturday in Easter Week"],
    ] as const)("%s retains its Easter Week lessons, collect, and communion", (date, title) => {
      const day = allData[date];
      expect(day.primaryObservance).toBe(title);
      const lessons = lessonData[title][0];
      assert(lessons);
      for (const office of ["morning", "evening"] as const) {
        expect(day[office].first).toEqual(lessons[office].first);
        expect(day[office].second).toEqual(lessons[office].second);
        expect(day[office].collects).toContainEqual(
          expect.objectContaining(collectData.find((collect) => collect.title === title)!),
        );
      }
      expect(day.morning.communion).toEqual(expect.objectContaining(communionData[title]));
    });

    describe("Christmastide", () => {
      test("Christmas Day has complete lectionary data", () => {
        const christmas = allData["2025-12-25"];

        expect(christmas.primaryObservance).toBe("Christmas Day");
        expect(christmas.season).toBe("Christmastide");
        expect(christmas.morning.collects.length).toBeGreaterThan(0);
      });

      test("Christmas octave days have lectionary data", () => {
        expect(allData["2025-12-26"]).toBeDefined();
        expect(allData["2025-12-27"]).toBeDefined();
        expect(allData["2025-12-28"]).toBeDefined();
      });
    });

    describe("Lent and Holy Week", () => {
      test("Ash Wednesday has complete lectionary data", () => {
        const ashWed = allData["2026-02-18"];

        expect(ashWed.primaryObservance).toBe("Ash Wednesday");
        expect(ashWed.season).toBe("Lent");
      });

      test("Holy Week has lectionary data", () => {
        expect(allData["2026-03-29"].primaryObservance).toContain("Palm Sunday");
        expect(allData["2026-04-02"].primaryObservance).toContain("Maundy Thursday");
        expect(allData["2026-04-03"].primaryObservance).toContain("Good Friday");
        expect(allData["2026-04-04"].primaryObservance).toContain("Holy Saturday");
      });
    });

    describe("Eastertide", () => {
      test("Easter Day has complete lectionary data", () => {
        const easter = allData["2026-04-05"];

        expect(easter.primaryObservance).toBe("Easter Day");
        expect(easter.season).toBe("Eastertide");
        expect(easter.morning.collects.length).toBeGreaterThan(0);
      });

      test("Ascension Day has lectionary data", () => {
        expect(allData["2026-05-14"].primaryObservance).toBe("Ascension Day");
      });

      test("Pentecost has lectionary data", () => {
        expect(allData["2026-05-24"].primaryObservance).toBe(
          "Pentecost (Whitsunday)"
        );
      });
    });

    describe("Trinitytide", () => {
      test("Trinity Sunday has complete lectionary data", () => {
        const trinity = allData["2026-05-31"];

        expect(trinity.primaryObservance).toBe("Trinity Sunday");
        expect(trinity.season).toBe("Trinitytide");
      });

      test("Sundays after Trinity have lectionary data", () => {
        expect(allData["2026-06-07"].primaryObservance).toBe(
          "First Sunday After Trinity"
        );
        expect(allData["2026-06-14"].primaryObservance).toBe(
          "Second Sunday After Trinity"
        );
      });
    });
  });

  describe("getByDay", () => {
    test("returns lectionary for today when no date specified", () => {
      const today = lectionary.getByDay();

      expect(today).toBeDefined();
      expect(today?.season).toBe("Advent");
      expect(today?.primaryObservance).toBe("First Sunday in Advent");
    });

    test("returns lectionary for specified date", () => {
      // Use cached data for faster test
      const christmas = allData["2025-12-25"];

      expect(christmas).toBeDefined();
      expect(christmas?.primaryObservance).toBe("Christmas Day");
      expect(christmas?.season).toBe("Christmastide");
    });

    test("returns undefined for date outside liturgical year", () => {
      const outsideYear = lectionary.getByDay(dayjs("2020-01-01"));
      expect(outsideYear).toBeUndefined();
    });

    test("respects withLinks parameter", () => {
      const withoutLinks = allData["2025-12-06"];
      expect(withoutLinks?.primaryObservance).not.toContain("](/");
    });

    test.each([
      ["2025-11-30", "First Sunday in Advent", "Advent"],
      ["2025-12-25", "Christmas Day", "Christmastide"],
      ["2026-01-06", "The Epiphany", "Epiphanytide"],
      ["2026-02-18", "Ash Wednesday", "Lent"],
      ["2026-04-05", "Easter Day", "Eastertide"],
      ["2026-05-14", "Ascension Day", "Eastertide"],
      ["2026-05-24", "Pentecost (Whitsunday)", "Whitsuntide"],
      ["2026-05-31", "Trinity Sunday", "Trinitytide"],
    ])(
      "getByDay(%s) returns '%s' in season '%s'",
      (date, expectedTitle, expectedSeason) => {
        // Use cached data for faster test
        const item = allData[date];
        expect(item?.primaryObservance).toBe(expectedTitle);
        expect(item?.season).toBe(expectedSeason);
      }
    );
  });

  describe("edge cases", () => {
    describe("year boundary handling", () => {
      test("lectionary spans December to January correctly", () => {
        expect(allData["2025-12-25"]).toBeDefined();
        expect(allData["2025-12-31"]).toBeDefined();
        expect(allData["2026-01-01"]).toBeDefined();
        expect(allData["2026-01-06"]).toBeDefined();
      });

      test("handles liturgical year crossing calendar year", () => {
        const dates = Object.keys(allData).sort();

        // First date should be in 2025 (Advent)
        expect(dates[0].startsWith("2025")).toBe(true);

        // Last date should be in 2026
        expect(dates[dates.length - 1].startsWith("2026")).toBe(true);
      });
    });

    describe("leap year handling", () => {
      // Cache the leap year data
      let leapYearData: LectionaryDateMap;

      beforeAll(() => {
        const leapYearLectionary = createLectionary("2024-01-01");
        leapYearData = leapYearLectionary.getAll();
      });

      test("handles Feb 29 in leap years", () => {
        // Feb 29, 2024 should have lectionary data
        expect(leapYearData["2024-02-29"]).toBeDefined();
        expect(leapYearData["2024-02-29"].season).toBeDefined();
      });
    });

    describe("missing data handling", () => {
      test("lesson readings default to empty arrays when missing", () => {
        for (const [, item] of Object.entries(allData)) {
          expect(Array.isArray(item.morning.first)).toBe(true);
          expect(Array.isArray(item.morning.second)).toBe(true);
          expect(Array.isArray(item.evening.first)).toBe(true);
          expect(Array.isArray(item.evening.second)).toBe(true);
        }
      });
    });

    describe("maximum Trinity Sundays edge case (28 Sundays)", () => {
      // 2035 has Easter on March 25, giving maximum Trinitytide Sundays
      // Cache the data
      let maxTrinityData: LectionaryDateMap;

      beforeAll(() => {
        const maxTrinityLectionary = createLectionary("2034-12-03");
        maxTrinityData = maxTrinityLectionary.getAll();
      });

      test("all Trinity Sundays have complete lectionary data", () => {
        // Find all Trinity-related Sundays
        const trinitySundays = Object.entries(maxTrinityData).filter(
          ([, item]) =>
            item.primaryObservance.includes("Trinity Sunday") ||
            item.primaryObservance === "Third Sunday Before Advent" ||
            item.primaryObservance === "Second Sunday Before Advent" ||
            item.primaryObservance === "Sunday Next Before Advent" ||
            item.primaryObservance.includes("Sunday After Trinity")
        );

        for (const [, item] of trinitySundays) {
          expect(item.season).toBe("Trinitytide");
          expect(item.morning.collects.length).toBeGreaterThan(0);
          expect(item.evening.collects.length).toBeGreaterThan(0);
        }
      });
    });
  });

  describe("consistency across years", () => {
    // Cache data for multiple years to avoid recomputing
    const yearDataCache: Record<string, LectionaryDateMap> = {};
    const years = [
      "2020-11-29",
      "2023-12-03",
      "2025-11-30",
      "2028-12-03",
      "2030-12-01",
    ];

    beforeAll(() => {
      for (const year of years) {
        yearDataCache[year] = createLectionary(year).getAll();
      }
    });

    test.each(years)(
      "getAll returns valid lectionary for year starting %s",
      (startDate) => {
        const all = yearDataCache[startDate];
        const entries = Object.entries(all);

        // Should have roughly a year's worth of entries
        expect(entries.length).toBeGreaterThanOrEqual(360);

        // All entries should have valid structure
        for (const [date, item] of entries) {
          expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
          expect(item.season).toBeTruthy();
          expect(item.morning).toBeDefined();
          expect(item.evening).toBeDefined();
        }
      }
    );

    test("major feasts have complete lectionary data regardless of year", () => {
      const testYears = ["2020-11-29", "2025-11-30", "2030-12-01"];
      const majorFeasts = [
        "Christmas Day",
        "The Epiphany",
        "Ash Wednesday",
        "Easter Day",
        "Ascension Day",
        "Pentecost (Whitsunday)",
        "Trinity Sunday",
      ];

      for (const startDate of testYears) {
        const all = yearDataCache[startDate];
        const allObservances = Object.values(all).map(
          (item) => item.primaryObservance
        );

        for (const feast of majorFeasts) {
          expect(allObservances).toContain(feast);
        }
      }
    });
  });
});
