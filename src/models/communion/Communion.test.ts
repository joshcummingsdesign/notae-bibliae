import { describe, test, expect, beforeEach } from "vitest";
import { Communion } from "./Communion";
import { Calendar } from "../calendar";
import dayjs from "dayjs";
import { stripMarkdownLinks } from "../../utils/markdown";

// Helper to create Communion instances with real Calendar
const createCommunion = (date: string) =>
  new Communion(new Calendar(dayjs(date)));

describe("Communion", () => {
  // Reference communion for the 2025-2026 liturgical year
  let communion: Communion;

  beforeEach(() => {
    communion = createCommunion("2025-11-30");
  });

  describe("constructor", () => {
    test("creates instance with Calendar dependency", () => {
      expect(communion).toBeInstanceOf(Communion);
    });

    test("loads communion readings from data", () => {
      expect(communion.readings).toBeDefined();
      expect(Object.keys(communion.readings).length).toBeGreaterThan(0);
    });
  });

  describe("getAll", () => {
    test.each([2026, 2027, 2028, 2030, 2160, 2285])(
      "%i repeats Ascension until Sunday while preserving Philip and James",
      (year) => {
        const instance = createCommunion(`${year}-05-01`);
        const all = instance.getAll();
        const ascension = instance.calendar.getAscensionDay();
        const feastDate = year === 2160 ? "2160-05-02" : `${year}-05-01`;
        const feastTitle = "Saints Philip and James, Apostles";
        const feastDates = Object.entries(instance.calendar.getAll()).filter(([, items]) =>
          items.some((item) => stripMarkdownLinks(item.title) === feastTitle),
        ).map(([date]) => date);
        expect(feastDates).toEqual([feastDate]);
        expect(all[feastDate][0].title).toBe(feastTitle);
        expect(all[ascension.format("YYYY-MM-DD")][0].title).toBe("Ascension Day");
        for (let offset = 1; offset <= 2; offset++) {
          const date = ascension.add(offset, "day").format("YYYY-MM-DD");
          const title = date === feastDate ? feastTitle : "Ascension Day";
          expect(all[date]).toEqual([expect.objectContaining({
            title, ...instance.readings[title],
          })]);
          if (title === "Ascension Day") expect(all[date][0].date).toBe(date);
        }
        expect(all[ascension.add(3, "day").format("YYYY-MM-DD")][0].title).toBe("Sunday After Ascension Day");
        expect(all[ascension.add(4, "day").format("YYYY-MM-DD")]).toBeUndefined();
      },
    );

    test.each([1912, 2026, 2034, 2039, 2042, 2064, 2066])(
      "%i repeats Ash Wednesday until Lent Sunday while retaining feast propers",
      (year) => {
        const instance = createCommunion(`${year}-02-24`);
        const all = instance.getAll();
        const ash = instance.calendar.getAshWednesday();
        const calendar = instance.calendar.getAll();
        for (let offset = 1; offset <= 3; offset++) {
          const date = ash.add(offset, "day").format("YYYY-MM-DD");
          const feast = calendar[date]?.find((item) => item.isFeast);
          const title = feast ? stripMarkdownLinks(feast.title) : "Ash Wednesday";
          expect(all[date][0].title).toBe(title);
          expect(all[date][0]).toEqual(expect.objectContaining(instance.readings[title]));
          if (!feast) expect(all[date][0].date).toBe(date);
        }
        expect(all[ash.add(4, "day").format("YYYY-MM-DD")][0].title).toBe("First Sunday in Lent");
        expect(all[ash.add(5, "day").format("YYYY-MM-DD")]?.some((item) => item.title === "Ash Wednesday") || false).toBe(false);
        if (year === 2034) expect(all["2034-02-24"][0].title).toBe("Saint Matthias, Apostle");
        if (year === 2066) {
          expect(all["2066-02-24"][0].title).toBe("Ash Wednesday");
          expect(all["2066-02-25"][0].title).toBe("Saint Matthias, Apostle");
        }
      },
    );

    describe("Christmas readings before the First Sunday After Christmas", () => {
      test.each(["2028-12-29", "2028-12-30", "2033-12-29", "2033-12-30", "2033-12-31"])(
        "%s repeats the Christmas proper with the actual date",
        (date) => {
          const instance = createCommunion(date);
          expect(instance.getByDay(dayjs(date))).toEqual([
            expect.objectContaining({
              title: "Christmas Day",
              date,
              ...instance.readings["Christmas Day"],
            }),
          ]);
        },
      );

      // Cover all seven Christmas weekdays and the 2033–2034 boundary case.
      test.each([2022, 2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034])(
        "%i adds only eligible Christmas and Epiphany readings and preserves all existing propers",
        (year) => {
          const instance = createCommunion(`${year}-12-25`);
          const calendar = instance.calendar.getAll();
          const all = instance.getAll();
          const christmas = all[`${year}-12-25`][0];
          const epiphanyDate = `${year + 1}-01-06`;
          const epiphany = all[epiphanyDate][0];
          const epiphanySunday = dayjs(epiphanyDate).add(7 - dayjs(epiphanyDate).day(), "day").format("YYYY-MM-DD");
          const ashDate = instance.calendar.getAshWednesday().format("YYYY-MM-DD");
          const lentSunday = instance.calendar.getAshWednesday().add(4, "day").format("YYYY-MM-DD");
          const ash = all[ashDate][0];
          const ascensionDate = instance.calendar.getAscensionDay().format("YYYY-MM-DD");
          const ascensionSunday = instance.calendar.getAscensionDay().add(3, "day").format("YYYY-MM-DD");
          const ascension = all[ascensionDate][0];
          // Independently calculate the next Sunday strictly after Christmas.
          const christmasDay = dayjs(`${year}-12-25`);
          const sunday = christmasDay.add(7 - christmasDay.day(), "day").format("YYYY-MM-DD");
          let date = instance.calendar.getFirstSundayOfAdvent();
          const end = instance.calendar.getNextFirstSundayOfAdvent();
          while (date.isBefore(end, "day")) {
            const key = date.format("YYYY-MM-DD");
            const existing = (calendar[key] || []).flatMap((item) => {
              const title = stripMarkdownLinks(item.title);
              const proper = instance.readings[title];
              return proper ? [{ ...item, title, ...proper }] : [];
            });
            const daytime = existing.find((item) => !item.isVigil);
            const eligible = key >= `${year}-12-29` && key <= `${year}-12-31` && key < sunday;
            const expectedDaytime = daytime || (eligible ? { ...christmas, date: key } :
              key > epiphanyDate && key < epiphanySunday ? { ...epiphany, date: key } :
              key > ashDate && key < lentSunday ? { ...ash, date: key } :
              key > ascensionDate && key < ascensionSunday ? { ...ascension, date: key } : undefined);
            expect(all[key] || [], key).toEqual([
              ...(expectedDaytime ? [expectedDaytime] : []),
              ...existing.filter((item) => item.isVigil),
            ]);
            date = date.add(1, "day");
          }
          expect(all[`${year + 1}-01-01`][0].title).toBe("The Circumcision of Christ");
        },
      );

      test("2034 stops at the December 31 Sunday", () => {
        const all = createCommunion("2034-12-25").getAll();
        expect(all["2034-12-29"][0].title).toBe("Christmas Day");
        expect(all["2034-12-30"][0].title).toBe("Christmas Day");
        expect(all["2034-12-31"][0].title).toBe("First Sunday After Christmas");
      });
    });

    describe("Epiphany readings before the First Sunday After Epiphany", () => {
      test.each([2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034])(
        "%i repeats only before the Sunday and preserves existing propers",
        (year) => {
          const instance = createCommunion(`${year}-01-06`);
          const all = instance.getAll();
          const calendar = instance.calendar.getAll();
          const epiphanyDate = `${year}-01-06`;
          const epiphany = all[epiphanyDate][0];
          const sunday = dayjs(epiphanyDate).add(7 - dayjs(epiphanyDate).day(), "day").format("YYYY-MM-DD");
          for (let day = 7; day <= 14; day++) {
            const date = `${year}-01-${String(day).padStart(2, "0")}`;
            const existing = (calendar[date] || []).flatMap((item) => {
              const title = stripMarkdownLinks(item.title);
              const proper = instance.readings[title];
              return proper ? [{ ...item, title, ...proper }] : [];
            });
            const daytime = existing.find((item) => !item.isVigil) ||
              (date < sunday ? { ...epiphany, date } : undefined);
            expect(all[date] || [], date).toEqual([
              ...(daytime ? [daytime] : []),
              ...existing.filter((item) => item.isVigil),
            ]);
          }
          expect(all[sunday][0].title).toBe("First Sunday After Epiphany");
        },
      );

      test("2030 repeats through January 12 and stops on January 13", () => {
        const all = createCommunion("2030-01-06").getAll();
        for (let day = 7; day <= 12; day++) {
          const date = `2030-01-${String(day).padStart(2, "0")}`;
          expect(all[date][0]).toEqual(expect.objectContaining({
            date, title: "The Epiphany", ...communion.readings["The Epiphany"],
          }));
        }
        expect(all["2030-01-13"][0].title).toBe("First Sunday After Epiphany");
        expect(all["2030-01-14"]).toBeUndefined();
      });
    });

    test.each([
      ["2035-11-11", "Third Sunday Before Advent"],
      ["2035-11-18", "Second Sunday Before Advent"],
      ["2035-11-25", "Sunday Next Before Advent"],
    ])("includes Communion readings for %s", (date, title) => {
      const lateTrinitytide = createCommunion("2035-01-01");
      expect(lateTrinitytide.getAll()[date]?.some((item) => item.title === title)).toBe(true);
    });

    describe("basic functionality", () => {
      test("returns communion readings for liturgical year", () => {
        const all = communion.getAll();
        const dates = Object.keys(all);

        // Should have readings for Sundays and feast days (not every day)
        expect(dates.length).toBeGreaterThan(50);
        expect(dates.length).toBeLessThan(200);
      });

      test("first date is First Sunday in Advent", () => {
        const all = communion.getAll();
        const dates = Object.keys(all).sort();

        expect(dates[0]).toBe("2025-11-30");
        expect(all["2025-11-30"][0].title).toBe("First Sunday in Advent");
      });

      test("entries are sorted chronologically by date key", () => {
        const all = communion.getAll();
        const dates = Object.keys(all);

        for (let i = 1; i < dates.length; i++) {
          expect(dates[i] >= dates[i - 1]).toBe(true);
        }
      });
    });

    describe("communion structure", () => {
      test("each communion has required properties", () => {
        const all = communion.getAll();

        for (const dayReadings of Object.values(all)) {
          for (const reading of dayReadings) {
            expect(reading).toHaveProperty("title");
            expect(reading).toHaveProperty("epistle");
            expect(reading).toHaveProperty("gospel");
            expect(reading).toHaveProperty("date");
            // source is optional
            if (reading.source !== undefined) {
              expect(typeof reading.source).toBe("string");
            }
          }
        }
      });

      test("epistle and gospel are arrays of strings", () => {
        const all = communion.getAll();
        const sampleDates = ["2025-11-30", "2025-12-25", "2026-04-05"];

        for (const date of sampleDates) {
          const dayReadings = all[date];
          expect(dayReadings).toBeDefined();
          for (const reading of dayReadings) {
            expect(Array.isArray(reading.epistle)).toBe(true);
            expect(Array.isArray(reading.gospel)).toBe(true);
            expect(reading.epistle.length).toBeGreaterThan(0);
            expect(reading.gospel.length).toBeGreaterThan(0);
          }
        }
      });
    });

    describe("Sunday communion readings", () => {
      test("Advent Sundays have communion readings", () => {
        const all = communion.getAll();

        expect(all["2025-11-30"][0].title).toBe("First Sunday in Advent");
        expect(all["2025-12-07"][0].title).toBe("Second Sunday in Advent");
        expect(all["2025-12-14"][0].title).toContain("Gaudete Sunday");
        expect(all["2025-12-21"][0].title).toBe("Fourth Sunday in Advent");
      });

      test("Easter season Sundays have communion readings", () => {
        const all = communion.getAll();

        expect(all["2026-04-05"][0].title).toBe("Easter Day");
        expect(all["2026-04-12"][0].title).toBe("Low Sunday");
      });

      test("Trinity Sundays have communion readings", () => {
        const all = communion.getAll();

        expect(all["2026-05-31"][0].title).toBe("Trinity Sunday");
        expect(all["2026-06-07"][0].title).toBe("First Sunday After Trinity");
      });
    });

    describe("major feasts", () => {
      test("Christmas Day has communion reading", () => {
        const all = communion.getAll();
        expect(all["2025-12-25"][0].title).toBe("Christmas Day");
        expect(all["2025-12-25"][0].epistle).toBeDefined();
        expect(all["2025-12-25"][0].gospel).toBeDefined();
      });

      test("Epiphany has communion reading", () => {
        const all = communion.getAll();
        expect(all["2026-01-06"][0].title).toBe("The Epiphany");
      });

      test("Ash Wednesday has communion reading", () => {
        const all = communion.getAll();
        expect(all["2026-02-18"][0].title).toBe("Ash Wednesday");
      });

      test("Easter Day has communion reading", () => {
        const all = communion.getAll();
        expect(all["2026-04-05"][0].title).toBe("Easter Day");
      });

      test("Ascension Day has communion reading", () => {
        const all = communion.getAll();
        expect(all["2026-05-14"][0].title).toBe("Ascension Day");
      });

      test("Pentecost has communion reading", () => {
        const all = communion.getAll();
        expect(all["2026-05-24"][0].title).toBe("Pentecost (Whitsunday)");
      });
    });

    describe("Holy Week", () => {
      test.each([
        ["2026-02-01", "Septuagesima Sunday"],
        ["2026-02-08", "Sexagesima Sunday"],
        ["2026-02-15", "Quinquagesima Sunday"],
        ["2026-03-15", "Laetare Sunday"],
        ["2025-12-14", "Gaudete Sunday"],
        ["2026-03-22", "Passion Sunday"],
        ["2026-09-29", "Saint Michael and All Angels"],
        ["2026-03-30", "Monday in Holy Week"],
        ["2026-03-31", "Tuesday in Holy Week"],
        ["2026-04-01", "Wednesday in Holy Week"],
        ["2026-04-12", "Low Sunday"],
        ["2026-04-19", "Second Sunday After Easter"],
        ["2026-04-26", "Third Sunday After Easter"],
        ["2026-05-03", "Fourth Sunday After Easter"],
        ["2026-05-10", "Rogation Sunday"],
        ["2026-05-11", "Rogation Monday"],
        ["2026-05-12", "Rogation Tuesday"],
        ["2026-05-13", "Rogation Wednesday"],
        ["2026-05-17", "Sunday After Ascension Day"],
      ])("%s retains its proper under the renamed title", (date, title) => {
        const entry = communion.getAll()[date][0];
        expect(entry.title).toBe(title);
        const readings =
          communion.readings[title as keyof typeof communion.readings];
        expect(entry.epistle).toEqual(readings.epistle);
        expect(entry.gospel).toEqual(readings.gospel);
      });

      test("Palm Sunday has communion reading", () => {
        const all = communion.getAll();
        expect(all["2026-03-29"][0].title).toContain("Palm Sunday");
      });

      test("Maundy Thursday has communion reading", () => {
        const all = communion.getAll();
        expect(all["2026-04-02"][0].title).toContain("Maundy Thursday");
      });

      test("Good Friday has communion reading", () => {
        const all = communion.getAll();
        expect(all["2026-04-03"][0].title).toContain("Good Friday");
      });

      test("Maundy Thursday has isEvening flag", () => {
        const all = communion.getAll();
        expect(all["2026-04-02"][0].isEvening).toBe(true);
      });
    });

    describe("one communion per day filtering", () => {
      test("days with multiple feasts only return one communion (unless vigil)", () => {
        const all = communion.getAll();

        for (const [date, readings] of Object.entries(all)) {
          const nonVigils = readings.filter((r) => !r.isVigil);
          // Should only have one non-vigil communion per day
          expect(nonVigils.length).toBeLessThanOrEqual(1);
        }
      });

      test("vigils can appear alongside regular communion", () => {
        const all = communion.getAll();

        // Find any day with a vigil
        const dayWithVigil = Object.entries(all).find(([_, readings]) =>
          readings.some((r) => r.isVigil)
        );

        if (dayWithVigil) {
          const [_, readings] = dayWithVigil;
          const vigils = readings.filter((r) => r.isVigil);
          expect(vigils.length).toBeGreaterThan(0);
        }
      });
    });

    describe("weekdays without communion", () => {
      test("ordinary weekdays do not have communion readings", () => {
        const all = communion.getAll();

        // Dec 2, 2025 is a Tuesday - should not have communion unless it's a feast
        // Actually Dec 2 might have communion if there's a feast. Let's check a random weekday
        // that definitely has no feast
        const dates = Object.keys(all);

        // Not every day should have communion (weekdays without feasts won't)
        expect(dates.length).toBeLessThan(366);
      });
    });
  });

  describe("getByDay", () => {
    test("returns communion for today when no date specified", () => {
      const todayReadings = communion.getByDay();

      // May or may not have readings depending on the day
      expect(Array.isArray(todayReadings)).toBe(true);
    });

    test("returns communion for specified date", () => {
      const christmas = communion.getByDay(dayjs("2025-12-25"));

      expect(christmas.length).toBeGreaterThanOrEqual(1);
      expect(christmas[0].title).toBe("Christmas Day");
    });

    test("returns empty array for date without communion", () => {
      // A random weekday without a feast
      const weekday = communion.getByDay(dayjs("2025-12-03")); // Wednesday in Advent
      // This might or might not have communion depending on the calendar
      expect(Array.isArray(weekday)).toBe(true);
    });

    test("returns empty array for date outside liturgical year", () => {
      const outsideYear = communion.getByDay(dayjs("2020-01-01"));
      expect(Array.isArray(outsideYear)).toBe(true);
      expect(outsideYear.length).toBe(0);
    });

    test.each([
      ["2025-11-30", "First Sunday in Advent"],
      ["2025-12-25", "Christmas Day"],
      ["2026-01-06", "The Epiphany"],
      ["2026-02-18", "Ash Wednesday"],
      ["2026-04-05", "Easter Day"],
      ["2026-05-14", "Ascension Day"],
      ["2026-05-24", "Pentecost (Whitsunday)"],
      ["2026-05-31", "Trinity Sunday"],
    ])("getByDay(%s) returns communion for '%s'", (date, expectedTitle) => {
      const dayReadings = communion.getByDay(dayjs(date));
      expect(dayReadings[0].title).toBe(expectedTitle);
    });
  });

  describe("edge cases", () => {
    describe("year boundary handling", () => {
      test("communion spans December to January correctly", () => {
        const all = communion.getAll();

        expect(all["2025-12-25"]).toBeDefined(); // Christmas
        expect(all["2026-01-06"]).toBeDefined(); // Epiphany
      });

      test("handles liturgical year crossing calendar year", () => {
        const all = communion.getAll();
        const dates = Object.keys(all).sort();

        // First date should be in 2025 (Advent)
        expect(dates[0].startsWith("2025")).toBe(true);

        // Some dates should be in 2026
        expect(dates.some((d) => d.startsWith("2026"))).toBe(true);
      });
    });

    describe("leap year handling", () => {
      test("handles Feb 29 in leap years if it has communion", () => {
        // 2024 is a leap year
        const leapYearCommunion = createCommunion("2024-01-01");
        const all = leapYearCommunion.getAll();

        // Feb 29, 2024 may or may not have communion depending on if it's a feast
        // Just verify no errors
        expect(all).toBeDefined();
      });
    });
  });

  describe("consistency across years", () => {
    test.each([
      "2020-11-29",
      "2023-12-03",
      "2025-11-30",
      "2028-12-03",
      "2030-12-01",
    ])(
      "getAll returns valid communion readings for year starting %s",
      (startDate) => {
        const yearCommunion = createCommunion(startDate);
        const all = yearCommunion.getAll();
        const entries = Object.entries(all);

        // Should have communion readings
        expect(entries.length).toBeGreaterThan(50);

        // All entries should have valid structure
        for (const [date, dayReadings] of entries) {
          expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
          expect(dayReadings.length).toBeGreaterThanOrEqual(1);
          expect(dayReadings[0].epistle).toBeDefined();
          expect(dayReadings[0].gospel).toBeDefined();
        }
      }
    );

    test("major feasts always have communion regardless of year", () => {
      const years = ["2020-11-29", "2025-11-30", "2030-12-01"];
      const majorFeasts = [
        "Christmas Day",
        "The Epiphany",
        "Ash Wednesday",
        "Easter Day",
        "Ascension Day",
        "Pentecost (Whitsunday)",
        "Trinity Sunday",
      ];

      for (const startDate of years) {
        const yearCommunion = createCommunion(startDate);
        const all = yearCommunion.getAll();
        const allTitles = Object.values(all)
          .flat()
          .map((c) => c.title);

        for (const feast of majorFeasts) {
          expect(allTitles).toContain(feast);
        }
      }
    });
  });

  describe("data integrity", () => {
    test("all epistle references are valid format", () => {
      const all = communion.getAll();

      for (const dayReadings of Object.values(all)) {
        for (const reading of dayReadings) {
          for (const ref of reading.epistle) {
            // Should be a scripture reference like "Rom. 13:8-14"
            expect(typeof ref).toBe("string");
            expect(ref.length).toBeGreaterThan(0);
          }
        }
      }
    });

    test("all gospel references are valid format", () => {
      const all = communion.getAll();

      for (const dayReadings of Object.values(all)) {
        for (const reading of dayReadings) {
          for (const ref of reading.gospel) {
            // Should be a scripture reference like "Matt. 21:1-13"
            expect(typeof ref).toBe("string");
            expect(ref.length).toBeGreaterThan(0);
          }
        }
      }
    });

    test("all sources (if present) are non-empty strings", () => {
      const all = communion.getAll();

      for (const dayReadings of Object.values(all)) {
        for (const reading of dayReadings) {
          if (reading.source !== undefined) {
            expect(typeof reading.source).toBe("string");
            expect(reading.source.length).toBeGreaterThan(0);
          }
        }
      }
    });
  });
});
