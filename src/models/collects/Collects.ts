import dayjs, { Dayjs } from "dayjs";
import isSameOrBefore from "dayjs/plugin/isSameOrBefore";
import { Calendar, CalendarItem } from "../calendar";
import { stripMarkdownLinks } from "../../utils/markdown";
import collectItems from "./collects.json";
import { CollectCalendarItem, CollectDateMap, CollectItem } from "./types";

dayjs.extend(isSameOrBefore);

export class Collects {
  calendar: Calendar;
  collects: CollectItem[];

  constructor(calendar: Calendar) {
    this.calendar = calendar;
    this.collects = collectItems as CollectItem[];
  }

  /**
   * Query the Collects.
   */
  queryCollects(): CollectItem[] {
    return this.collects;
  }

  /**
   * Match calendar items to their collects.
   */
  private matchCollects(calendarItems: CalendarItem[]): CollectCalendarItem[] {
    return calendarItems.flatMap((item) => {
      const title = stripMarkdownLinks(item.title);
      const collect = this.collects.find((c) => title.startsWith(c.title));
      if (!collect) return [];
      return [
        {
          ...item,
          title,
          collect: collect.text,
          children: collect.children,
          source: collect.source,
          notes: collect.notes,
        },
      ];
    });
  }

  /**
   * Check if a collect is a primary (Sunday or principal feast, excluding some).
   */
  private isPrimary(c: CollectCalendarItem): boolean {
    const excludedFeasts = [
      "The Annunciation of the Blessed Virgin Mary",
      "All Saints' Day",
    ];
    const isPrincipal =
      c.isPrincipalFeast && !excludedFeasts.some((f) => c.title.includes(f));
    return isPrincipal || !!c.isSunday;
  }

  /**
   * Get all Collects for the liturgical year.
   */
  getAll(): CollectDateMap {
    const calendarData = this.calendar.getAll();
    const startDate = this.calendar.getFirstSundayOfAdvent();
    const endDate = this.calendar
      .getNextFirstSundayOfAdvent()
      .subtract(1, "day");

    const output: CollectDateMap = {};
    let lastPrimary: CollectCalendarItem | null = null;
    let sundayItems: CalendarItem[] | undefined;
    let currentDay = startDate;

    while (currentDay.isSameOrBefore(endDate, "day")) {
      const date = currentDay.format("YYYY-MM-DD");
      const calendarItems = calendarData[date] || [];
      const todayCollects = this.matchCollects(calendarItems);

      // Rank 1 feasts reset the primary tracking
      if (todayCollects.some((c) => c.rank === 1)) {
        lastPrimary = null;
      }

      // Update primary tracking
      let primary = todayCollects.find((c) => this.isPrimary(c));
      if (!primary && currentDay.day() === 0) {
        // Remember a hidden Sunday without replacing the feast's displayed collect.
        sundayItems ??= this.calendar.getTrinitytideDays().filter((item) => item.isSunday);
        primary = this.matchCollects(
          sundayItems.filter((item) => item.date === date),
        ).find((c) => this.isPrimary(c));
      }
      if (primary) {
        lastPrimary = primary;
      }

      // Build output for this day
      const isVigil = calendarItems.some((item) => item.isVigil);

      if (todayCollects.length > 0) {
        // Vigils with only one collect (the vigil itself) also get the previous Sunday
        if (isVigil && todayCollects.length === 1 && lastPrimary) {
          output[date] = [lastPrimary, ...todayCollects];
        } else {
          output[date] = todayCollects;
        }
      } else if (lastPrimary) {
        output[date] = [lastPrimary];
      }

      currentDay = currentDay.add(1, "day");
    }

    // Add repeats after normal selection so they do not change primary tracking.
    const repeatCalendar = this.calendar.queryCalendarItems();
    for (const collect of this.matchCollects(repeatCalendar)) {
      const repeat = this.collects.find((c) => collect.title.startsWith(c.title))?.repeat;
      if (!repeat) continue;
      let stopDate: Dayjs;
      let endingVigilDate: string | undefined;
      if (repeat.inclusiveDays !== undefined) {
        stopDate = dayjs(collect.date).add(repeat.inclusiveDays, "day");
      } else {
        // Use the unranked calendar so a feast cannot hide the endpoint Sunday.
        const endpoint = repeatCalendar.find((item) =>
          stripMarkdownLinks(item.title) === repeat.until && item.date >= collect.date,
        );
        if (!endpoint) throw new Error(`Collect repeat endpoint not found: ${repeat.until}`);
        if (endpoint.isVigil) endingVigilDate = endpoint.date;
        stopDate = dayjs(endpoint.date).add(endpoint.isVigil ? 1 : 0, "day");
      }

      for (let day = dayjs(collect.date); day.isBefore(stopDate, "day"); day = day.add(1, "day")) {
        if (day.isBefore(startDate, "day") || day.isAfter(endDate, "day")) continue;
        const date = day.format("YYYY-MM-DD");
        const existing = output[date] || [];
        const retainInEvening = !collect.isVigil && date !== endingVigilDate && existing.some((c) => c.isVigil);
        const samePrayer = existing.find((c) => c.collect === collect.collect);
        if (samePrayer) {
          if (retainInEvening && !samePrayer.isVigil && !samePrayer.eveningRepeatPosition) {
            output[date] = existing.map((c) => c === samePrayer
              ? { ...c, eveningRepeatPosition: repeat.position }
              : c);
          }
          continue;
        }
        const repeatedCollect = retainInEvening
          ? { ...collect, eveningRepeatPosition: repeat.position }
          : collect;
        output[date] = repeat.position === "before"
          ? [repeatedCollect, ...existing]
          : [...existing, repeatedCollect];
      }
    }

    return output;
  }

  /**
   * Get Collects by date.
   */
  getByDay(date: Dayjs = this.calendar.getToday()): CollectCalendarItem[] {
    return this.getAll()[date.format("YYYY-MM-DD")] || [];
  }
}
