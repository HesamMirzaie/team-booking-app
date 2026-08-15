import { describe, expect, it } from "vitest";
import { deriveAvailableSlots } from "./dates";

const at = (hour: number) => new Date(`2026-08-15T${String(hour).padStart(2, "0")}:00:00Z`);

describe("deriveAvailableSlots", () => {
  it("uses half-open intervals and merges touching reservations", () => {
    expect(deriveAvailableSlots(at(9), at(13), [
      { startsAt: at(10), endsAt: at(11) },
      { startsAt: at(11), endsAt: at(12) },
    ])).toEqual([
      { startsAt: at(9), endsAt: at(10) },
      { startsAt: at(12), endsAt: at(13) },
    ]);
  });
});
