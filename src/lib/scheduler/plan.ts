// [ENGINE · pure scheduling logic (no database, no UI)]
// The roster being built: one cell per employee per day. An empty cell means "on duty, nothing
// decided yet". The generator fills cells phase by phase; nothing here knows the rules.

import type { EntryStatus, ISODate } from "./types";

export type Cell = { status: EntryStatus; brandProcessIds: string[]; locked: boolean };

const OFF: ReadonlySet<EntryStatus> = new Set(["WEEKLY_OFF", "LEAVE", "COMP_OFF", "UNAVAILABLE"]);

export class RosterPlan {
  private readonly cells = new Map<string, Cell>();

  get(employeeId: string, date: ISODate): Cell | undefined {
    return this.cells.get(`${employeeId}|${date}`);
  }

  set(employeeId: string, date: ISODate, cell: Cell): void {
    this.cells.set(`${employeeId}|${date}`, cell);
  }

  /** Away for the whole day (weekly off, leave, comp-off, unavailable). A HOLIDAY is not "off" here:
   *  a backup can still be called in on a holiday, and earns a comp-off for it. */
  isOff(employeeId: string, date: ISODate): boolean {
    const cell = this.get(employeeId, date);
    return cell !== undefined && OFF.has(cell.status);
  }

  /** Can the generator give this person (more) work on this day? Manager-locked cells never change. */
  canTakeWork(employeeId: string, date: ISODate): boolean {
    const cell = this.get(employeeId, date);
    return !this.isOff(employeeId, date) && !cell?.locked;
  }

  workload(employeeId: string, date: ISODate): string[] {
    return this.get(employeeId, date)?.brandProcessIds ?? [];
  }

  assign(employeeId: string, date: ISODate, brandProcessId: string): void {
    const cell = this.get(employeeId, date);
    this.set(employeeId, date, {
      status: "WORK",
      brandProcessIds: [...(cell?.brandProcessIds ?? []), brandProcessId],
      locked: false,
    });
  }
}
