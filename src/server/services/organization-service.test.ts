import { describe, expect, it } from "vitest";
import { createOrganizationSlug } from "./organization-service";

describe("createOrganizationSlug", () => {
  it("normalizes the name and adds a unique suffix", () => {
    expect(createOrganizationSlug("  Café & Design  ", "123e4567-e89b-12d3-a456-426614174000"))
      .toBe("cafe-design-123e4567-e89b-12d3-a456-426614174000");
  });

  it("keeps the generated slug within the database limit", () => {
    expect(createOrganizationSlug("a".repeat(120), "123e4567-e89b-12d3-a456-426614174000")).toHaveLength(77);
  });

  it("falls back when the name has no ASCII slug characters", () => {
    expect(createOrganizationSlug("تهران", "123e4567-e89b-12d3-a456-426614174000"))
      .toBe("organization-123e4567-e89b-12d3-a456-426614174000");
  });
});
