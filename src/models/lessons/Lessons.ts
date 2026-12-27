import dayjs, { Dayjs } from "dayjs";
import isSameOrBefore from "dayjs/plugin/isSameOrBefore";
import isSameOrAfter from "dayjs/plugin/isSameOrAfter";
import isBetween from "dayjs/plugin/isBetween";
import { Calendar } from "../calendar";
import lessonData from "./lessons.json";
import { stripMarkdownLinks } from "@/utils/markdown";
import { LessonDateMap, LessonEntry, Office, OfficeDay, VigilLessonEntry } from "./types";

dayjs.extend(isSameOrBefore);
dayjs.extend(isSameOrAfter);
dayjs.extend(isBetween);

export class Lessons {
  private calendar: Calendar;

  constructor(calendar: Calendar) {
    this.calendar = calendar;
  }

  /**
   * Apply alternate readings based on liturgical conditions.
   */
  private applyAlternates(
    lesson: LessonEntry,
    currentDay: Dayjs,
  ): { morning: Office; evening: Office } {
    if (!lesson.alternates) {
      return { morning: lesson.morning, evening: lesson.evening };
    }

    let morning = { ...lesson.morning };
    let evening = { ...lesson.evening };
    const alt = lesson.alternates;

    if (alt.afterSeptuagesima) {
      const septuagesima = this.calendar.getSeptuagesima();
      if (currentDay.isSameOrAfter(septuagesima, "day")) {
        if (alt.afterSeptuagesima.morning) {
          morning = { ...morning, ...alt.afterSeptuagesima.morning };
        }
        if (alt.afterSeptuagesima.evening) {
          evening = { ...evening, ...alt.afterSeptuagesima.evening };
        }
      }
    }

    if (alt.afterEaster) {
      const easter = this.calendar.getEasterSunday();
      if (currentDay.isSameOrAfter(easter, "day")) {
        if (alt.afterEaster.morning) {
          morning = { ...morning, ...alt.afterEaster.morning };
        }
        if (alt.afterEaster.evening) {
          evening = { ...evening, ...alt.afterEaster.evening };
        }
      }
    }

    if (alt.inFirstSundayAfterTrinity) {
      const trinity = this.calendar.getTrinitySunday();
      const firstSundayAfterTrinity = trinity.add(1, "week");
      const secondSundayAfterTrinity = trinity.add(2, "week");
      if (
        currentDay.isSameOrAfter(firstSundayAfterTrinity, "day") &&
        currentDay.isBefore(secondSundayAfterTrinity, "day")
      ) {
        if (alt.inFirstSundayAfterTrinity.morning) {
          morning = { ...morning, ...alt.inFirstSundayAfterTrinity.morning };
        }
        if (alt.inFirstSundayAfterTrinity.evening) {
          evening = { ...evening, ...alt.inFirstSundayAfterTrinity.evening };
        }
      }
    }

    if (alt.afterThirdSundayAfterTrinity) {
      const trinity = this.calendar.getTrinitySunday();
      const thirdSundayAfterTrinity = trinity.add(3, "week");
      if (currentDay.isAfter(thirdSundayAfterTrinity, "day")) {
        if (alt.afterThirdSundayAfterTrinity.morning) {
          morning = { ...morning, ...alt.afterThirdSundayAfterTrinity.morning };
        }
        if (alt.afterThirdSundayAfterTrinity.evening) {
          evening = { ...evening, ...alt.afterThirdSundayAfterTrinity.evening };
        }
      }
    }

    if (alt.inOrAfterThirdSundayAfterTrinity) {
      const trinity = this.calendar.getTrinitySunday();
      const thirdSundayAfterTrinity = trinity.add(3, "week");
      if (currentDay.isSameOrAfter(thirdSundayAfterTrinity, "day")) {
        if (alt.inOrAfterThirdSundayAfterTrinity.morning) {
          morning = {
            ...morning,
            ...alt.inOrAfterThirdSundayAfterTrinity.morning,
          };
        }
        if (alt.inOrAfterThirdSundayAfterTrinity.evening) {
          evening = {
            ...evening,
            ...alt.inOrAfterThirdSundayAfterTrinity.evening,
          };
        }
      }
    }

    return { morning, evening };
  }

  /**
   * Get all lessons.
   */
  getAll(): LessonDateMap {
    const data: Record<string, (LessonEntry | VigilLessonEntry | null)[]> = lessonData;
    const calendarData = this.calendar.getAll();
    const sundays = this.calendar.getAllSundays();
    const seasons = this.calendar.getSeasons();
    const startDate = this.calendar.getFirstSundayOfAdvent();
    const endDate = this.calendar
      .getNextFirstSundayOfAdvent()
      .subtract(1, "day");
    let currentDay = startDate;
    let lastSunday = "";

    const output: LessonDateMap = {};

    while (currentDay.isSameOrBefore(endDate, "day")) {
      const index = currentDay.day();
      const date = currentDay.format("YYYY-MM-DD");
      const dateStr = currentDay.format("MMMM D");
      const event = calendarData[date];
      // Prefer feast days over Sundays
      const preferredEvent =
        event && event.length > 0
          ? event.find((e) => e.isFeast) || event[0]
          : undefined;
      let lookupKey = preferredEvent
        ? stripMarkdownLinks(preferredEvent.title)
        : "";
      // A lesser saint may precede the weekday note without having Office propers.
      if (!data[lookupKey]?.[0]?.morning) {
        const weekdayNote = event?.find((item) =>
          item.isNote && item.title.endsWith("After Ash Wednesday"),
        );
        if (weekdayNote) lookupKey = stripMarkdownLinks(weekdayNote.title);
      }
      if (index === 0 && !data[lookupKey]?.[0]?.morning) {
        lookupKey = sundays[date] || lookupKey;
      }
      const dateLessons = data[dateStr];
      const lessons = data[lookupKey];
      const lessonEntry = lessons?.[0];

      // If there's a feast day (calendar event with lessons), use it
      if (lessonEntry?.morning) {
        const { morning, evening } = this.applyAlternates(
          lessonEntry,
          currentDay,
        );
        output[date] = {
          title: lookupKey,
          morning,
          evening,
        };
      } else if (index !== 0 && lastSunday) {
        // For weekdays (Mon-Sat), Sunday cycle takes precedence over explicit dates
        const sundayLessons = data[lastSunday];
        const weekdayLesson = sundayLessons?.[index];
        if (weekdayLesson?.morning) {
          // Use "the" before ordinal names (First Sunday, etc.) or "Sunday Before", but not proper names (Sexagesima, Trinity Sunday, etc.)
          const needsArticle =
            /^(First|Second|Third|Fourth|Fifth|Sixth|Seventh|Eighth|Ninth|Tenth|Eleventh|Twelfth|Thirteenth|Fourteenth|Fifteenth|Sixteenth|Seventeenth|Eighteenth|Nineteenth|Twentieth|Twenty-|Sunday)/i.test(
              lastSunday,
            );
          const article = needsArticle ? "the " : "";
          const title = `${dayjs().day(index).format("dddd")} After ${article}${lastSunday}`;
          output[date] = {
            title,
            ...weekdayLesson,
          };
        } else if (dateLessons?.[0]?.morning) {
          // Fall back to explicit date if no weekday lesson
          const weekday = currentDay.format("dddd");
          const season =
            seasons.find((s) =>
              currentDay.isBetween(dayjs(s.start), dayjs(s.end), "day", "[]"),
            )?.name || "";
          output[date] = {
            title: `${weekday} in ${season}`,
            ...dateLessons[0]!,
          };
        }
      } else if (dateLessons?.[0]?.morning) {
        // For Sundays or before first Sunday, use explicit date lessons
        const weekday = currentDay.format("dddd");
        const season =
          seasons.find((s) =>
            currentDay.isBetween(dayjs(s.start), dayjs(s.end), "day", "[]"),
          )?.name || "";
        output[date] = {
          title: `${weekday} in ${season}`,
          ...dateLessons[0]!,
        };
      }

      // Evening-only vigils overlay the normal day; full-day entries retain their precedence.
      const vigil = event?.find((e) => {
        const entry = data[stripMarkdownLinks(e.title)]?.[0];
        return e.isVigil && entry && !entry.morning;
      });
      if (vigil && output[date]) {
        output[date].evening = data[stripMarkdownLinks(vigil.title)][0]!.evening;
      }

      // If it's a Sunday, get its name and set it as lastSunday
      if (index === 0) {
        if (sundays[date]) {
          lastSunday = sundays[date];
        }
      }

      // Advance to next day
      currentDay = currentDay.add(1, "day");
    }

    return output;
  }

  /**
   * Get today's lessons.
   */
  getToday(): OfficeDay {
    const today = this.calendar.getToday();
    const lessons = this.getAll();
    return lessons[today.format("YYYY-MM-DD")];
  }
}
