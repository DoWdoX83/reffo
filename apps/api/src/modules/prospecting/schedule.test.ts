import { describe, expect, it } from "vitest";
import {
  campaignEndDate,
  dailyCap,
  inSendWindow,
  localTime,
  remainingTicks,
  sendsForTick,
  workingDayIndex,
} from "./schedule";

const PARIS = "Europe/Paris";
const WEEK = [1, 2, 3, 4, 5];

describe("localTime (Europe/Paris)", () => {
  it("follows the winter offset (UTC+1)", () => {
    expect(localTime(new Date("2026-03-28T08:30:00Z"), PARIS)).toEqual({
      date: "2026-03-28",
      weekday: 6,
      hour: 9,
      minute: 30,
    });
  });

  it("follows the summer offset after the DST change (UTC+2)", () => {
    expect(localTime(new Date("2026-03-30T08:30:00Z"), PARIS)).toMatchObject({ weekday: 1, hour: 10 });
  });

  it("goes back to winter time at the end of October", () => {
    expect(localTime(new Date("2026-10-26T08:30:00Z"), PARIS)).toMatchObject({ weekday: 1, hour: 9 });
  });

  it("uses the Paris calendar day around midnight UTC", () => {
    expect(localTime(new Date("2026-12-14T23:30:00Z"), PARIS).date).toBe("2026-12-15");
  });
});

describe("inSendWindow", () => {
  it("allows Monday to Friday between 9 h and 17 h only", () => {
    expect(inSendWindow(new Date("2026-12-15T08:00:00Z"), PARIS, WEEK, 9, 17)).toBe(true); // mardi 9 h
    expect(inSendWindow(new Date("2026-12-15T07:59:00Z"), PARIS, WEEK, 9, 17)).toBe(false); // 8 h 59
    expect(inSendWindow(new Date("2026-12-15T16:00:00Z"), PARIS, WEEK, 9, 17)).toBe(false); // 17 h
  });

  it("never sends on weekends", () => {
    expect(inSendWindow(new Date("2026-12-19T10:00:00Z"), PARIS, WEEK, 9, 17)).toBe(false); // samedi
    expect(inSendWindow(new Date("2026-12-20T10:00:00Z"), PARIS, WEEK, 9, 17)).toBe(false); // dimanche
  });

  it("keeps 9 h local time across the DST change", () => {
    expect(inSendWindow(new Date("2026-03-30T07:00:00Z"), PARIS, WEEK, 9, 17)).toBe(true); // 9 h été
    expect(inSendWindow(new Date("2026-03-27T07:00:00Z"), PARIS, WEEK, 9, 17)).toBe(false); // 8 h hiver
  });
});

describe("campaign calendar", () => {
  it("ends after N working days, weekends skipped", () => {
    expect(campaignEndDate("2026-12-14", 5, WEEK)).toBe("2026-12-18");
    expect(campaignEndDate("2026-12-18", 5, WEEK)).toBe("2026-12-24");
  });

  it("indexes working days only", () => {
    expect(workingDayIndex("2026-12-14", "2026-12-14", WEEK)).toBe(0);
    expect(workingDayIndex("2026-12-14", "2026-12-16", WEEK)).toBe(2);
    expect(workingDayIndex("2026-12-18", "2026-12-21", WEEK)).toBe(1);
    expect(workingDayIndex("2026-12-14", "2026-12-19", WEEK)).toBe(-1);
    expect(workingDayIndex("2026-12-14", "2026-12-11", WEEK)).toBe(-1);
  });
});

describe("caps and pacing", () => {
  it("applies the ramp-up, then the lowest ceiling", () => {
    const ramp = [10, 20, 35, 50, 50];
    expect(dailyCap(ramp, 0, 50, 50, 50)).toBe(10);
    expect(dailyCap(ramp, 3, 50, 50, 50)).toBe(50);
    expect(dailyCap(ramp, 9, 50, 50, 50)).toBe(50);
    expect(dailyCap(ramp, 3, 50, 30, 50)).toBe(30);
    expect(dailyCap(ramp, -1, 50)).toBe(0);
  });

  it("spreads the remaining quota over the remaining ticks", () => {
    expect(sendsForTick(10, 48)).toBe(1);
    expect(sendsForTick(50, 5)).toBe(4);
    expect(sendsForTick(0, 10)).toBe(0);
    expect(sendsForTick(5, 0)).toBe(0);
  });

  it("counts the ticks left before the end of the window", () => {
    expect(remainingTicks(new Date("2026-12-15T15:55:00Z"), PARIS, 17)).toBe(1); // 16 h 55
    expect(remainingTicks(new Date("2026-12-15T16:05:00Z"), PARIS, 17)).toBe(0); // 17 h 05
    expect(remainingTicks(new Date("2026-12-15T08:00:00Z"), PARIS, 17)).toBe(48); // 9 h
  });
});
