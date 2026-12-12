import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import FieldRow from "../../../components/screen/field-row";

describe("FieldRow", () => {
  it("renders its fields", () => {
    render(
      <FieldRow>
        <span>One</span>
        <span>Two</span>
      </FieldRow>,
    );
    expect(screen.getByText("One")).toBeInTheDocument();
    expect(screen.getByText("Two")).toBeInTheDocument();
  });

  it("shares the full width equally on wide screens", () => {
    const { container } = render(
      <FieldRow>
        <span>One</span>
      </FieldRow>,
    );
    expect(container.firstElementChild).toHaveClass("sm:grid-flow-col", "sm:auto-cols-fr", "sm:grid-cols-none");
  });

  it("stretches a lone last field across both columns on small screens", () => {
    const { container } = render(
      <FieldRow>
        <span>One</span>
      </FieldRow>,
    );
    const classes = (container.firstElementChild as HTMLElement).className;
    expect(classes).toContain("grid-cols-2");
    expect(classes).toContain("[&>:last-child:nth-child(odd)]:col-span-2");
  });
});
