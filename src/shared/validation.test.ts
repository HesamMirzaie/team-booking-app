import { describe, expect, it } from "vitest";
import { createBookingSchema, createOrganizationValuesSchema } from "./validation";

const valid = {
  organizationId: "c7467fc1-c494-4aa0-a55e-9af21562eae4",
  resourceId: "a3ec18c2-76d8-4d93-b61c-8dba07730d48",
  title: "Design review",
  startsAt: "2026-08-15T10:00:00Z",
  endsAt: "2026-08-15T11:00:00Z",
};

describe("createBookingSchema", () => {
  it("coerces valid timestamp input", () => {
    expect(createBookingSchema.parse(valid).startsAt).toBeInstanceOf(Date);
  });

  it.each([
    ["zero duration", { ...valid, endsAt: valid.startsAt }],
    ["backwards interval", { ...valid, startsAt: valid.endsAt, endsAt: valid.startsAt }],
    ["invalid id", { ...valid, resourceId: "not-an-id" }],
    ["empty title", { ...valid, title: "  " }],
  ])("rejects %s", (_name, input) => {
    expect(createBookingSchema.safeParse(input).success).toBe(false);
  });
});

describe("createOrganizationValuesSchema", () => {
  it("trims a valid organization name", () => {
    expect(createOrganizationValuesSchema.parse({ name: "  Acme Engineering  " })).toEqual({ name: "Acme Engineering" });
  });

  it.each(["", "   ", "a".repeat(121)])("rejects an invalid organization name", (name) => {
    expect(createOrganizationValuesSchema.safeParse({ name }).success).toBe(false);
  });
});
