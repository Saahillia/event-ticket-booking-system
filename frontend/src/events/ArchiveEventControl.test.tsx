import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ArchiveEventControl from "./ArchiveEventControl";

describe("ArchiveEventControl", () => {
  it("requires an explicit confirmation and explains booking history is preserved", async () => {
    const user = userEvent.setup();
    const onArchive = vi.fn();
    render(
      <ArchiveEventControl eventName="Tech Summit" onArchive={onArchive} />,
    );

    await user.click(screen.getByRole("button", { name: "Archive event" }));
    expect(
      screen.getByText(
        "This event will leave upcoming listings and cannot be booked or edited. Its event and booking records will remain saved; this is not permanent deletion.",
      ),
    ).toBeInTheDocument();
    expect(onArchive).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Confirm archive" }));
    expect(onArchive).toHaveBeenCalledOnce();
  });

  it("allows cancelling the confirmation and reports server errors", async () => {
    const user = userEvent.setup();
    const onArchive = vi.fn();
    render(
      <ArchiveEventControl
        error="Unable to archive this event."
        eventName="Tech Summit"
        onArchive={onArchive}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Archive event" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(
      screen.queryByRole("button", { name: "Confirm archive" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Unable to archive this event.",
    );
    expect(onArchive).not.toHaveBeenCalled();
  });
});
