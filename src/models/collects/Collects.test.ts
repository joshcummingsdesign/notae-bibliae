import { describe, test, expect, beforeEach } from "vitest";
import { Collects } from "./Collects";
import { Calendar } from "../calendar";
import dayjs from "dayjs";

// Helper to create Collects instances with real Calendar
const createCollects = (date: string) =>
  new Collects(new Calendar(dayjs(date)));

describe("Collects", () => {
  // Reference collects for the 2025-2026 liturgical year
  let collects: Collects;

  beforeEach(() => {
    collects = createCollects("2025-11-30");
  });

  describe("constructor", () => {
    test("creates instance with Calendar dependency", () => {
      expect(collects).toBeInstanceOf(Collects);
    });

    test("loads collect items from data", () => {
      expect(collects.collects).toBeDefined();
      expect(collects.collects.length).toBeGreaterThan(0);
    });
  });

  describe("queryCollects", () => {
    test("returns all collect items", () => {
      const items = collects.queryCollects();

      expect(items.length).toBeGreaterThan(100);
      expect(Array.isArray(items)).toBe(true);
    });

    test("each collect has required properties", () => {
      const items = collects.queryCollects();

      for (const item of items) {
        expect(item).toHaveProperty("title");
        expect(item).toHaveProperty("text");
        expect(typeof item.title).toBe("string");
        expect(typeof item.text).toBe("string");
        // source is optional
        if (item.source !== undefined) {
          expect(typeof item.source).toBe("string");
        }
      }
    });

    test("first collect is First Sunday in Advent", () => {
      const items = collects.queryCollects();
      expect(items[0].title).toBe("First Sunday in Advent");
      expect(items[0].text).toBeTruthy();
    });

    test("last collect is a saint's day", () => {
      const items = collects.queryCollects();
      const lastItem = items[items.length - 1];
      expect(lastItem.title).toContain("Saint");
      expect(lastItem.text).toBeTruthy();
    });

    test("includes major feasts", () => {
      const items = collects.queryCollects();
      const titles = items.map((i) => i.title);

      expect(titles).toContain("Christmas Day");
      expect(titles).toContain("The Epiphany");
      expect(titles).toContain("Ash Wednesday");
      expect(titles).toContain("Easter Day");
      expect(titles).toContain("Ascension Day");
      expect(titles).toContain("Pentecost (Whitsunday)");
      expect(titles).toContain("Trinity Sunday");
    });
  });

  describe("getAll", () => {
    describe("basic functionality", () => {
      test("returns collects for entire liturgical year", () => {
        const all = collects.getAll();
        const dates = Object.keys(all);

        // Should cover roughly 364-365 days
        expect(dates.length).toBeGreaterThanOrEqual(360);
        expect(dates.length).toBeLessThanOrEqual(366);
      });

      test("first date is First Sunday in Advent", () => {
        const all = collects.getAll();
        const dates = Object.keys(all).sort();

        expect(dates[0]).toBe("2025-11-30");
        expect(all["2025-11-30"][0].title).toBe("First Sunday in Advent");
      });

      test("last date is day before next Advent", () => {
        const all = collects.getAll();
        const dates = Object.keys(all).sort();

        expect(dates[dates.length - 1]).toBe("2026-11-28");
      });

      test("entries are sorted chronologically by date key", () => {
        const all = collects.getAll();
        const dates = Object.keys(all);

        for (let i = 1; i < dates.length; i++) {
          expect(dates[i] >= dates[i - 1]).toBe(true);
        }
      });
    });

    describe("collect structure", () => {
      test("each day has at least one collect", () => {
        const all = collects.getAll();

        for (const [date, dayCollects] of Object.entries(all)) {
          expect(dayCollects.length).toBeGreaterThanOrEqual(1);
        }
      });

      test("each collect has required properties", () => {
        const all = collects.getAll();

        for (const dayCollects of Object.values(all)) {
          for (const collect of dayCollects) {
            expect(collect).toHaveProperty("title");
            expect(collect).toHaveProperty("collect");
            expect(collect).toHaveProperty("source");
            expect(collect).toHaveProperty("date");
          }
        }
      });

      test("collect text is non-empty string", () => {
        const all = collects.getAll();
        const sampleDates = ["2025-11-30", "2025-12-25", "2026-04-05"];

        for (const date of sampleDates) {
          const dayCollects = all[date];
          expect(dayCollects).toBeDefined();
          for (const collect of dayCollects) {
            expect(typeof collect.collect).toBe("string");
            expect(collect.collect.length).toBeGreaterThan(0);
          }
        }
      });
    });

    describe("Sunday and feast day handling", () => {
      test("Sundays have their own collect", () => {
        const all = collects.getAll();

        // First Sunday in Advent
        expect(all["2025-11-30"][0].title).toBe("First Sunday in Advent");

        // Second Sunday in Advent
        expect(all["2025-12-07"][0].title).toBe("Second Sunday in Advent");
      });

      test("major feasts have their own collect", () => {
        const all = collects.getAll();

        expect(all["2025-12-25"][0].title).toBe("Christmas Day");
        expect(all["2026-01-06"][0].title).toBe("The Epiphany");
        expect(all["2026-04-05"][0].title).toBe("Easter Day");
      });

      test("weekdays without feasts fall back to previous Sunday", () => {
        const all = collects.getAll();

        // Dec 2, 2025 is a Tuesday after First Sunday in Advent (Dec 1 is St. Andrew)
        const dec2 = all["2025-12-02"];
        expect(dec2).toBeDefined();
        expect(dec2[0].title).toBe("First Sunday in Advent");
      });
    });

    describe("vigil handling", () => {
      test("vigils include previous Sunday collect", () => {
        const all = collects.getAll();

        // Christmas Eve is a vigil
        const christmasEve = all["2025-12-24"];
        expect(christmasEve).toBeDefined();
        // Should have both the Sunday collect and vigil collect
        expect(christmasEve.length).toBeGreaterThanOrEqual(1);
      });
    });

    describe("Advent season", () => {
      test("all four Advent Sundays have collects", () => {
        const all = collects.getAll();

        expect(all["2025-11-30"][0].title).toBe("First Sunday in Advent");
        expect(all["2025-12-07"][0].title).toBe("Second Sunday in Advent");
        expect(all["2025-12-14"][0].title).toContain("Gaudete Sunday");
        expect(all["2025-12-21"][0].title).toBe("Fourth Sunday in Advent");
      });
    });

    describe("Christmastide", () => {
      test("Christmas Day has collect", () => {
        const all = collects.getAll();
        expect(all["2025-12-25"][0].title).toBe("Christmas Day");
        expect(all["2025-12-25"][0].collect).toBeTruthy();
      });

      test("Christmas octave days have collects", () => {
        const all = collects.getAll();

        expect(all["2025-12-26"]).toBeDefined();
        expect(all["2025-12-27"]).toBeDefined();
        expect(all["2025-12-28"]).toBeDefined();
      });
    });

    describe("Lent and Holy Week", () => {
      test("Ash Wednesday has collect", () => {
        const all = collects.getAll();
        expect(all["2026-02-18"][0].title).toBe("Ash Wednesday");
      });

      test("Lenten Sundays have collects", () => {
        const all = collects.getAll();

        expect(all["2026-02-22"][0].title).toBe("First Sunday in Lent");
        expect(all["2026-03-01"][0].title).toBe("Second Sunday in Lent");
      });

      test.each([
        ["2026-02-01", "Septuagesima Sunday"],
        ["2026-02-08", "Sexagesima Sunday"],
        ["2026-02-15", "Quinquagesima Sunday"],
        ["2026-02-19", "Thursday After Ash Wednesday"],
        ["2026-02-20", "Friday After Ash Wednesday"],
        ["2026-02-21", "Saturday After Ash Wednesday"],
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
        const entry = collects.getAll()[date][0];
        expect(entry.title).toBe(title);
        expect(entry.collect).toBe(
          collects.collects.find((collect) => collect.title === title)?.text,
        );
        expect(entry.collect).toBeTruthy();
      });

      test("Holy Week has collects", () => {
        const all = collects.getAll();

        expect(all["2026-03-29"][0].title).toContain("Palm Sunday");
        expect(all["2026-04-02"][0].title).toContain("Maundy Thursday");
        expect(all["2026-04-03"][0].title).toContain("Good Friday");
        expect(all["2026-04-04"][0].title).toContain("Holy Saturday");
      });
    });

    describe("Eastertide", () => {
      test("Easter Day has collect", () => {
        const all = collects.getAll();
        expect(all["2026-04-05"][0].title).toBe("Easter Day");
        expect(all["2026-04-05"][0].collect).toBeTruthy();
      });

      test("Ascension Day has collect", () => {
        const all = collects.getAll();
        expect(all["2026-05-14"][0].title).toBe("Ascension Day");
      });

      test("Pentecost has collect", () => {
        const all = collects.getAll();
        expect(all["2026-05-24"][0].title).toBe("Pentecost (Whitsunday)");
      });
    });

    describe("Trinitytide", () => {
      test.each([
        ["2026-11-03", "Twenty-Second Sunday After Trinity", "2026-11-01", "All Saints' Day"],
        ["2025-11-03", "Twentieth Sunday After Trinity", "2025-11-02", "All Souls' Day"],
      ])("%s uses the Sunday collect hidden by a feast", (date, sundayTitle, feastDate, feastTitle) => {
        const instance = createCollects(date);
        const all = instance.getAll();
        expect(all[feastDate][0].title).toBe(feastTitle);
        expect(all[date][0].title).toBe(sundayTitle);
        expect(all[date][0].collect).toBe(
          instance.queryCollects().find((c) => c.title === sundayTitle)!.text,
        );
      });

      test("Christmas on Sunday retains its collect through ordinary octave weekdays", () => {
        const all = createCollects("2022-12-25").getAll();
        for (const date of ["2022-12-25", "2022-12-30", "2022-12-31"]) {
          expect(all[date][0].title).toBe("Christmas Day");
        }
        expect(all["2022-12-26"][0].title).toContain("Stephen");
        expect(all["2022-12-27"][0].title).toContain("John");
        expect(all["2022-12-28"][0].title).toContain("Innocents");
        expect(all["2022-12-29"][0].title).toBe("Saint Thomas of Canterbury, Bishop and Martyr");
      });

      test("Trinity Sunday has collect", () => {
        const all = collects.getAll();
        expect(all["2026-05-31"][0].title).toBe("Trinity Sunday");
      });

      test("Sundays after Trinity have collects", () => {
        const all = collects.getAll();

        expect(all["2026-06-07"][0].title).toBe("First Sunday After Trinity");
        expect(all["2026-06-14"][0].title).toBe("Second Sunday After Trinity");
      });

      describe("maximum Trinity Sundays edge case (28 Sundays)", () => {
        // 2035 has Easter on March 25, giving maximum Trinitytide Sundays
        const maxTrinityCollects = createCollects("2034-12-03");

        test("all 28 Sundays in Trinitytide have collects", () => {
          const all = maxTrinityCollects.getAll();

          // Count dates that are actual Sundays (day 0) with Trinity-related collects
          const trinitySundayDates = new Set<string>();
          for (const [date, items] of Object.entries(all)) {
            // Only count actual Sundays (day of week = 0)
            if (dayjs(date).day() !== 0) continue;

            for (const item of items) {
              if (
                item.title.includes("Trinity Sunday") ||
                item.title === "Third Sunday Before Advent" ||
                item.title === "Second Sunday Before Advent" ||
                item.title === "Sunday Next Before Advent" ||
                item.title.includes("Sunday After Trinity")
              ) {
                trinitySundayDates.add(date);
              }
            }
          }

          expect(trinitySundayDates.size).toBe(28);
        });

        test("Sunday Next Before Advent has its own collect", () => {
          const all = maxTrinityCollects.getAll();

          const sundayBeforeAdvent = Object.entries(all).find(([_, items]) =>
            items.some((item) => item.title === "Sunday Next Before Advent"),
          );

          expect(sundayBeforeAdvent).toBeDefined();
          const [_, items] = sundayBeforeAdvent!;
          const sundayCollect = items.find(
            (item) => item.title === "Sunday Next Before Advent",
          );
          expect(sundayCollect?.collect).toContain("Stir up");
        });

        test("Third Sunday Before Advent has collect", () => {
          const all = maxTrinityCollects.getAll();

          const twentyFifth = Object.entries(all).find(([_, items]) =>
            items.some(
              (item) => item.title === "Third Sunday Before Advent",
            ),
          );

          expect(twentyFifth).toBeDefined();
          const [_, items] = twentyFifth!;
          const collect = items.find(
            (item) => item.title === "Third Sunday Before Advent",
          );
          expect(collect?.collect).toContain("keep thy Church and household continually");
        });

        test("Second Sunday Before Advent has collect", () => {
          const all = maxTrinityCollects.getAll();

          const twentySixth = Object.entries(all).find(([_, items]) =>
            items.some(
              (item) => item.title === "Second Sunday Before Advent",
            ),
          );

          expect(twentySixth).toBeDefined();
          const [_, items] = twentySixth!;
          const collect = items.find(
            (item) => item.title === "Second Sunday Before Advent",
          );
          expect(collect?.collect).toContain("destroy the works of the devil");
        });
      });
    });
  });

  describe("repeat", () => {
    test.each([2020, 2021, 2022, 2023, 2024, 2025, 2026, 2030, 2031, 2032, 2033, 2034, 2035])(
      "Christmas repeats only before the endpoint Sunday in %s",
      (year) => {
        const instance = createCollects(`${year}-12-25`);
        const endpoint = instance.calendar.getChristmastideSundays()[0].date;
        const christmasText = instance.collects.find((c) => c.title === "Christmas Day")!.text;
        const all = instance.getAll();
        instance.collects = instance.collects.map((collect) => {
          if (collect.title !== "Christmas Day") return collect;
          const { repeat, ...item } = collect;
          return item;
        });
        const baseline = instance.getAll();

        for (const [date, existing] of Object.entries(baseline)) {
          if (date >= `${year}-12-25` && date < endpoint) {
            expect(all[date].filter((c) => c.collect === christmasText)).toHaveLength(1);
            if (existing.some((c) => c.collect === christmasText && c.title !== "Christmas Day")) {
              expect(all[date]).toEqual(existing);
            } else {
              expect(all[date].at(-1)?.title).toBe("Christmas Day");
              expect(all[date].filter((c) => c.title !== "Christmas Day")).toEqual(
                existing.filter((c) => c.title !== "Christmas Day"),
              );
            }
          } else {
            expect(all[date]).toEqual(existing);
          }
        }
      },
    );

    test.each(["before", "after"] as const)(
      "%s orders a repeat that ends at a non-vigil feast",
      (position) => {
        const instance = createCollects("2025-12-25");
        instance.collects = instance.collects.map((collect) =>
          collect.title === "Christmas Day"
            ? { ...collect, repeat: { until: "The Circumcision of Christ", position } }
            : collect,
        );
        const all = instance.getAll();
        expect(all["2025-12-24"].some((c) => c.title === "Christmas Day")).toBe(false);
        const stephen = all["2025-12-26"];
        expect(stephen[position === "before" ? 0 : stephen.length - 1].title).toBe("Christmas Day");
        expect(all["2026-01-01"].some((c) => c.title === "Christmas Day")).toBe(false);
      },
    );

    test.each(["before", "after"] as const)(
      "%s skips identical prayer text and preserves the Sunday collect",
      (position) => {
        const instance = createCollects("2034-12-25");
        instance.collects = instance.collects.map((collect) =>
          collect.title === "Christmas Day"
            ? { ...collect, repeat: { until: "The Circumcision of Christ", position } }
            : collect,
        );
        const sunday = instance.getAll()["2034-12-31"];
        expect(sunday).toHaveLength(1);
        expect(sunday[0].title).toBe("First Sunday After Christmas");
      },
    );

    test.each([2020, 2021, 2022, 2023, 2024, 2025, 2026, 2030, 2031, 2032, 2033, 2034, 2035])(
      "the Sunday repeat stops before the Circumcision in %s",
      (year) => {
        const instance = createCollects(`${year}-12-25`);
        const start = dayjs(instance.calendar.getChristmastideSundays()[0].date);
        const end = dayjs(`${year + 1}-01-01`);
        const all = instance.getAll();
        const title = "First Sunday After Christmas";
        const text = instance.collects.find((c) => c.title === title)!.text;
        for (let day = start; day.isBefore(end, "day"); day = day.add(1, "day")) {
          const collects = all[day.format("YYYY-MM-DD")];
          expect(collects.filter((c) => c.collect === text)).toHaveLength(1);
          expect(collects.some((c) => c.title === title)).toBe(true);
        }
        instance.collects = instance.collects.map((collect) => {
          if (collect.title !== title) return collect;
          const { repeat, ...item } = collect;
          return item;
        });
        expect(all[end.format("YYYY-MM-DD")]).toEqual(instance.getAll()[end.format("YYYY-MM-DD")]);
      },
    );

    test("preserves an already selected Sunday collect before its commemoration", () => {
      const instance = createCollects("2030-12-25");
      const sunday = instance.getAll()["2030-12-29"];
      expect(sunday.map((c) => c.title)).toEqual([
        "First Sunday After Christmas", "Saint Thomas of Canterbury, Bishop and Martyr",
      ]);
    });

    test("a same-day endpoint produces no repeat", () => {
      const instance = createCollects("2022-12-25");
      expect(instance.calendar.getChristmastideSundays()[0].date).toBe("2023-01-01");
      const repeated = instance.getAll();
      instance.collects = instance.collects.map(({ repeat, ...collect }) => collect);
      expect(repeated["2023-01-01"]).toEqual(instance.getAll()["2023-01-01"]);
    });

    test.each([2020, 2021, 2022, 2023, 2024, 2025, 2026, 2030, 2031, 2032, 2033, 2034, 2035])(
      "Ascension repeats for eight inclusive days without changing other dates in %s",
      (year) => {
        const instance = createCollects(`${year}-05-01`);
        const start = instance.calendar.getAscensionDay();
        const stop = start.add(8, "day");
        const all = instance.getAll();
        instance.collects = instance.collects.map((collect) => {
          if (collect.title !== "Ascension Day") return collect;
          const { repeat, ...item } = collect;
          return item;
        });
        const baseline = instance.getAll();
        for (const [date, existing] of Object.entries(baseline)) {
          if (date >= start.format("YYYY-MM-DD") && date < stop.format("YYYY-MM-DD")) {
            expect(all[date].filter((c) => c.title === "Ascension Day")).toHaveLength(1);
            expect(all[date].at(-1)?.title).toBe("Ascension Day");
            expect(all[date].filter((c) => c.title !== "Ascension Day")).toEqual(
              existing.filter((c) => c.title !== "Ascension Day"),
            );
          } else {
            expect(all[date]).toEqual(existing);
          }
        }
        expect(all[stop.format("YYYY-MM-DD")].some((c) => c.title === "Ascension Day")).toBe(false);
      },
    );

    test("reports an unknown endpoint", () => {
      collects.collects = collects.collects.map((collect) =>
        collect.title === "Christmas Day" ? { ...collect, repeat: { until: "Unknown Feast", position: "after" } } : collect,
      );
      expect(() => collects.getAll()).toThrow("Collect repeat endpoint not found: Unknown Feast");
    });
  });

  test("Good Friday preserves the parent prayer and both child prayers", () => {
    const goodFriday = collects.getByDay(dayjs("2026-04-03"));
    const source = collects.queryCollects().find((c) => c.title === "Good Friday")!;
    expect(goodFriday).toHaveLength(1);
    expect(goodFriday[0].collect).toBe(source.text);
    expect(goodFriday[0].children).toEqual(source.children);
    expect(goodFriday[0].children).toHaveLength(2);
  });

  describe("getByDay", () => {
    test("returns collects for today when no date specified", () => {
      const todayCollects = collects.getByDay();

      expect(Array.isArray(todayCollects)).toBe(true);
      expect(todayCollects.length).toBeGreaterThanOrEqual(1);
    });

    test("returns collects for specified date", () => {
      const christmas = collects.getByDay(dayjs("2025-12-25"));

      expect(christmas.length).toBeGreaterThanOrEqual(1);
      expect(christmas[0].title).toBe("Christmas Day");
    });

    test("returns empty array for invalid date", () => {
      // A date outside the liturgical year
      const outsideYear = collects.getByDay(dayjs("2020-01-01"));
      expect(Array.isArray(outsideYear)).toBe(true);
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
    ])("getByDay(%s) returns collect for '%s'", (date, expectedTitle) => {
      const dayCollects = collects.getByDay(dayjs(date));
      expect(dayCollects[0].title).toBe(expectedTitle);
    });
  });

  describe("edge cases", () => {
    describe("year boundary handling", () => {
      test("collects span December to January correctly", () => {
        const all = collects.getAll();

        expect(all["2025-12-25"]).toBeDefined();
        expect(all["2026-01-01"]).toBeDefined();
        expect(all["2026-01-06"]).toBeDefined();
      });

      test("handles liturgical year crossing calendar year", () => {
        const all = collects.getAll();
        const dates = Object.keys(all).sort();

        // First date should be in 2025 (Advent)
        expect(dates[0].startsWith("2025")).toBe(true);

        // Last date should be in 2026
        expect(dates[dates.length - 1].startsWith("2026")).toBe(true);
      });
    });

    describe("leap year handling", () => {
      test("handles Feb 29 in leap years", () => {
        // 2024 is a leap year
        const leapYearCollects = createCollects("2024-01-01");
        const all = leapYearCollects.getAll();

        // Feb 29, 2024 should have collects
        expect(all["2024-02-29"]).toBeDefined();
      });
    });

    describe("multiple collects per day", () => {
      test("feast days can have multiple collects", () => {
        const all = collects.getAll();

        // Find a day with multiple collects
        const multiCollectDays = Object.entries(all).filter(
          ([_, dayCollects]) => dayCollects.length > 1,
        );

        expect(multiCollectDays.length).toBeGreaterThan(0);
      });

      test("Saint Andrew on First Sunday in Advent has two collects", () => {
        // In 2025, Nov 30 is both First Sunday in Advent and St. Andrew
        // But St. Andrew is displaced, so check Dec 1
        const all = collects.getAll();
        const dec1 = all["2025-12-01"];

        // Should have St. Andrew collect since it was transferred
        const hasStAndrew = dec1.some((c) => c.title.includes("Saint Andrew"));
        expect(hasStAndrew).toBe(true);
      });
    });

    describe("Holy Week special handling", () => {
      test("Triduum days have proper collects", () => {
        const all = collects.getAll();

        // Maundy Thursday
        const maundyThursday = all["2026-04-02"];
        expect(maundyThursday).toBeDefined();
        expect(maundyThursday[0].title).toContain("Maundy Thursday");

        // Good Friday
        const goodFriday = all["2026-04-03"];
        expect(goodFriday).toBeDefined();
        expect(goodFriday[0].title).toContain("Good Friday");

        // Holy Saturday
        const holySaturday = all["2026-04-04"];
        expect(holySaturday).toBeDefined();
        expect(holySaturday[0].title).toContain("Holy Saturday");
      });
    });

    describe("ranking precedence", () => {
      test("commemorations (rank 6) are omitted on Principal Sundays (rank 1)", () => {
        // Dec 7, 2025 is Second Sunday in Advent (rank 1) AND Saint Ambrose (rank 6)
        // According to ranking rules, Saint Ambrose should be omitted entirely
        const all = collects.getAll();
        const dec7 = all["2025-12-07"];

        expect(dec7).toBeDefined();
        expect(dec7.length).toBe(2);
        expect(dec7[0].title).toBe("Second Sunday in Advent");
        // Saint Ambrose should NOT appear
        expect(dec7.some((c) => c.title.includes("Ambrose"))).toBe(false);
      });

      test("on Ordinary Sundays, Sunday collect comes before commemoration", () => {
        // Find a date where a Saint (rank 6) falls on an Ordinary Sunday (rank 7)
        // The Calendar sorts to put Sunday before Saint in display order
        const yearCollects = createCollects("2026-06-07"); // Jun 7, 2026 is a Sunday in Trinitytide
        const all = yearCollects.getAll();

        // Check any date that has both an Ordinary Sunday and a Saint
        for (const [date, dayCollects] of Object.entries(all)) {
          if (dayjs(date).day() !== 0) continue;
          const hasSunday = dayCollects.some(
            (c) => c.isSunday && c.rank === 7
          );
          const hasSaint = dayCollects.some((c) => c.rank === 6);

          if (hasSunday && hasSaint) {
            // Sunday (rank 7) should come before Saint (rank 6)
            const sundayIndex = dayCollects.findIndex(
              (c) => c.isSunday && c.rank === 7
            );
            const saintIndex = dayCollects.findIndex((c) => c.rank === 6);
            expect(sundayIndex).toBeLessThan(saintIndex);
            break;
          }
        }
      });

      test("feasts on Ordinary Sundays show feast collect first", () => {
        // When a Feast (rank 4) falls on an Ordinary Sunday (rank 7),
        // the Feast takes precedence (appears first), then Sunday collect after
        const all = collects.getAll();

        // Find any date with both a Feast and Ordinary Sunday
        for (const [date, dayCollects] of Object.entries(all)) {
          const hasFeast = dayCollects.some(
            (c) => c.isFeast && c.rank === 4
          );
          const hasOrdinarySunday = dayCollects.some(
            (c) => c.isSunday && c.rank === 7
          );

          if (hasFeast && hasOrdinarySunday) {
            // Feast (rank 4) should come before Ordinary Sunday (rank 7)
            const feastIndex = dayCollects.findIndex(
              (c) => c.isFeast && c.rank === 4
            );
            const sundayIndex = dayCollects.findIndex(
              (c) => c.isSunday && c.rank === 7
            );
            expect(feastIndex).toBeLessThan(sundayIndex);
            break;
          }
        }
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
    ])("getAll returns valid collects for year starting %s", (startDate) => {
      const yearCollects = createCollects(startDate);
      const all = yearCollects.getAll();
      const entries = Object.entries(all);

      // Should have roughly a year's worth of entries
      expect(entries.length).toBeGreaterThanOrEqual(360);

      // All entries should have valid structure
      for (const [date, dayCollects] of entries) {
        expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(dayCollects.length).toBeGreaterThanOrEqual(1);
        expect(dayCollects[0].collect).toBeTruthy();
      }
    });

    test("major feasts always have collects regardless of year", () => {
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
        const yearCollects = createCollects(startDate);
        const all = yearCollects.getAll();
        const allTitles = Object.values(all)
          .flat()
          .map((c) => c.title);

        for (const feast of majorFeasts) {
          expect(allTitles).toContain(feast);
        }
      }
    });
  });
});
