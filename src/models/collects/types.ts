import { CalendarItem } from "../calendar";

export interface CollectItem {
  title: string;
  text: string;
  children?: string[];
  source?: string;
  notes?: string;
  repeat?: {
    position: "before" | "after";
  } & (
    | { until: string; inclusiveDays?: never }
    | { inclusiveDays: number; until?: never }
  );
}

export interface CollectCalendarItem extends CalendarItem {
  collect: string;
  children?: string[];
  source?: string;
  notes?: string;
  eveningRepeatPosition?: "before" | "after";
}

export interface CollectDateMap {
  [date: string]: CollectCalendarItem[];
}

export type CollectRes = {
  liturgicalYear: number;
} & CollectDateMap;
