import dayjs, { Dayjs } from "dayjs";
import isSameOrBefore from "dayjs/plugin/isSameOrBefore";
import { Calendar, CalendarItem } from "../calendar";
import { stripMarkdownLinks } from "../../utils/markdown";
import communionData from "./communion.json";
import {
  CommunionCalendarItem,
  CommunionDateMap,
  CommunionItem,
} from "./types";

dayjs.extend(isSameOrBefore);

export class Communion {
  calendar: Calendar;
  readings: Record<string, CommunionItem>;

  constructor(calendar: Calendar) {
    this.calendar = calendar;
    this.readings = communionData;
  }

  /**
   * Match calendar items to their communion readings.
   */
  private matchReadings(
    calendarItems: CalendarItem[],
  ): CommunionCalendarItem[] {
    return calendarItems
      .map((item) => {
        const title = stripMarkdownLinks(item.title);
        const reading = this.readings[title as keyof typeof this.readings];
        if (!reading) return null;
        return { ...item, title, ...reading };
      })
      .filter((item): item is CommunionCalendarItem => item !== null);
  }

  /**
   * Get all Communion readings for the liturgical year.
   */
  getAll(): CommunionDateMap {
    const calendarData = this.calendar.getAll();
    const startDate = this.calendar.getFirstSundayOfAdvent();
    const endDate = this.calendar
      .getNextFirstSundayOfAdvent()
      .subtract(1, "day");

    const output: CommunionDateMap = {};
    const christmasDate = `${startDate.year()}-12-25`;
    const christmas = this.matchReadings(calendarData[christmasDate] || []).find(
      (item) => item.title === "Christmas Day",
    );
    const firstSundayAfterChristmas = this.calendar
      .getChristmastideSundays()
      .find((item) => item.title === "First Sunday After Christmas")!;
    const epiphanyDate = this.calendar.getEpiphany().format("YYYY-MM-DD");
    const epiphany = this.matchReadings(calendarData[epiphanyDate] || []).find(
      (item) => item.title === "The Epiphany",
    );
    const firstSundayAfterEpiphany = this.calendar
      .getEpiphanytideSundays()
      .find((item) => item.title === "First Sunday After Epiphany")!;
    const ashWednesdayDate = this.calendar.getAshWednesday().format("YYYY-MM-DD");
    const ashWednesday = this.matchReadings(calendarData[ashWednesdayDate] || []).find(
      (item) => item.title === "Ash Wednesday",
    );
    const firstSundayInLent = this.calendar.getAshWednesday().add(4, "day").format("YYYY-MM-DD");
    const ascensionDay = this.calendar.getAscensionDay();
    const ascensionDate = ascensionDay.format("YYYY-MM-DD");
    const ascension = this.matchReadings(calendarData[ascensionDate] || []).find(
      (item) => item.title === "Ascension Day",
    );
    const sundayAfterAscension = ascensionDay.add(3, "day").format("YYYY-MM-DD");
    let currentDay = startDate;

    while (currentDay.isSameOrBefore(endDate, "day")) {
      const date = currentDay.format("YYYY-MM-DD");
      const calendarItems = calendarData[date] || [];
      const todayReadings = this.matchReadings(calendarItems);

      // Repeat Christmas on December 29–31 only before its first Sunday.
      if (
        christmas &&
        currentDay.month() === 11 &&
        currentDay.date() >= 29 &&
        date < firstSundayAfterChristmas.date &&
        !todayReadings.some((item) => !item.isVigil)
      ) {
        todayReadings.unshift({ ...christmas, date });
      }

      // Repeat Epiphany from January 7 until its first Sunday.
      if (
        epiphany &&
        date > epiphanyDate &&
        date < firstSundayAfterEpiphany.date &&
        !todayReadings.some((item) => !item.isVigil)
      ) {
        todayReadings.unshift({ ...epiphany, date });
      }

      // Repeat Ash Wednesday on Thursday–Saturday without an existing proper.
      if (
        ashWednesday &&
        date > ashWednesdayDate &&
        date < firstSundayInLent &&
        !todayReadings.some((item) => !item.isVigil)
      ) {
        todayReadings.unshift({ ...ashWednesday, date });
      }

      // Feast propers, including transferred Philip and James, take precedence.
      if (
        ascension &&
        date > ascensionDate &&
        date < sundayAfterAscension &&
        !todayReadings.some((item) => !item.isVigil)
      ) {
        todayReadings.unshift({ ...ascension, date });
      }

      // Only one communion per day unless the second is a vigil
      const filtered =
        todayReadings.length > 1
          ? [
              todayReadings.find((r) => !r.isVigil),
              ...todayReadings.filter((r) => r.isVigil),
            ].filter((r): r is CommunionCalendarItem => r !== undefined)
          : todayReadings;

      if (filtered.length > 0) {
        output[date] = filtered;
      }

      currentDay = currentDay.add(1, "day");
    }

    return output;
  }

  /**
   * Get Communion readings by date.
   */
  getByDay(date: Dayjs = this.calendar.getToday()): CommunionCalendarItem[] {
    return this.getAll()[date.format("YYYY-MM-DD")] || [];
  }
}
