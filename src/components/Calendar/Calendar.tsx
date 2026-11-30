"use client";
import { useEffect, useState } from "react";
import { Loader } from "@/components/Loader";
import Markdown from "react-markdown";
import remarkSmartypants from "remark-smartypants";
import { yearToRoman } from "@/utils/yearToRoman";
import { Calendar as CalendarClass } from "@/models/calendar";

export const Calendar = () => {
  const [text, setText] = useState<string | null>(null);

  useEffect(() => {
    const calendar = new CalendarClass();
    const calendarData = calendar.getFormattedSeasonItems();
    const liturgicalYear = calendar.getLiturgicalYear();

    // Build Markdown by season
    const markdown = Object.entries(calendarData)
      .map(([seasonName, items]) => {
        const list = items.map((item) => `- ${item}`).join("\n");
        return `## ${seasonName}\n${list}`;
      })
      .join("\n\n");

    // Full Markdown
    setText(
      [
        `**Anno Domini ${yearToRoman(liturgicalYear)}**`,
        "",
        "---",
        "",
        markdown,
      ].join("\n"),
    );
  }, []);

  if (text === null) return <Loader />;

  return (
    <>
      <Markdown remarkPlugins={[remarkSmartypants]}>{text}</Markdown>
      <br />
      <hr />
      <small>
        <a href="/events/liturgical-calendar.ics" download>
          ⤓ Download Calendar
        </a>
      </small>
    </>
  );
};
