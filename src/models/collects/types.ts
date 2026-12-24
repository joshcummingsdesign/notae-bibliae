import { CalendarItem } from "../calendar";

export interface CollectItem {
  title: string;
  text: string;
  children?: string[];
  source?: string;
  notes?: string;
  repeat?: {
    until: string;
    position: "before" | "after";
  };
}

export interface CollectCalendarItem extends CalendarItem {
  collect: string;
  children?: string[];
  source?: string;
  notes?: string;
}

export interface CollectDateMap {
  [date: string]: CollectCalendarItem[];
}

export type CollectRes = {
  liturgicalYear: number;
} & CollectDateMap;
