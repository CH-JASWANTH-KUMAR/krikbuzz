import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TeamIdentity, resolveNationalFlag } from "./team-identity";

describe("TeamIdentity", () => {
  it("resolves international national teams (including Women and U19 variants) to flags", () => {
    expect(resolveNationalFlag("Australia Women")?.code).toBe("AU");
    expect(resolveNationalFlag("Sri Lanka Women")?.code).toBe("LK");
    expect(resolveNationalFlag("Indonesia Women")?.code).toBe("ID");
    expect(resolveNationalFlag("Philippines Women")?.code).toBe("PH");
    expect(resolveNationalFlag("Thailand")?.code).toBe("TH");
    expect(resolveNationalFlag("Uzbekistan")?.code).toBe("UZ");
    expect(resolveNationalFlag("India U19")?.code).toBe("IN");
    expect(resolveNationalFlag("England")?.code).toBe("GB");
  });

  it("never maps franchise or domestic teams to a country flag", () => {
    expect(resolveNationalFlag("Real Challengers Bengaluru")).toBeNull();
    expect(resolveNationalFlag("Mumbai Indians")).toBeNull();
    expect(resolveNationalFlag("Services")).toBeNull();
    expect(resolveNationalFlag("Haryana")).toBeNull();
    expect(resolveNationalFlag("Royal Titans")).toBeNull();
    expect(resolveNationalFlag("Blue Chargers")).toBeNull();
    expect(resolveNationalFlag("Unknown XI")).toBeNull();
  });

  it("renders SVG flag for national teams and initials monogram for domestic/unknown teams", () => {
    const { rerender } = render(
      <TeamIdentity name="Sri Lanka Women" code="SLW" size="large" announceLabel />,
    );
    expect(screen.getByRole("img", { name: "Sri Lanka Women flag" })).toBeInTheDocument();

    rerender(<TeamIdentity name="Services" code="SER" size="default" />);
    expect(screen.getByText("SER")).toBeInTheDocument();
  });
});
