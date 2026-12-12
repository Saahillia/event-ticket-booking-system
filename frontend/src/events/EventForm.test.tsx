import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import EventForm from "./EventForm";

describe("EventForm", () => {
  it("submits the entered India time as a UTC instant", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const localStart = "2099-04-05T14:30";
    render(<EventForm mode="create" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText("Event code"), "TECH-1");
    await user.type(screen.getByLabelText("Event name"), "Tech Summit");
    await user.type(screen.getByLabelText("Venue"), "Main Hall");
    await user.selectOptions(screen.getByLabelText("Category"), "CONFERENCE");
    fireEvent.change(screen.getByLabelText("Event start time"), {
      target: { value: localStart },
    });
    await user.type(screen.getByLabelText("Ticket price (INR)"), "99.50");
    await user.type(screen.getByLabelText("Available tickets"), "12");
    await user.click(screen.getByRole("button", { name: "Create event" }));

    expect(onSubmit).toHaveBeenCalledWith({
      mode: "create",
      event: {
        eventCode: "TECH-1",
        name: "Tech Summit",
        venue: "Main Hall",
        category: "CONFERENCE",
        startsAt: "2099-04-05T09:00:00.000Z",
        ticketPrice: "99.50",
        availableTickets: 12,
      },
    });
  });

  it("submits edits without allowing inventory changes", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const startsAt = "2099-04-05T14:30:00.000Z";
    render(
      <EventForm
        event={{
          id: "event-1",
          eventCode: "TECH-1",
          name: "Tech Summit",
          venue: "Main Hall",
          category: "CONFERENCE",
          startsAt,
          ticketPrice: "99.50",
          availableTickets: 12,
        }}
        mode="edit"
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByLabelText("Event start time")).toHaveValue(
      "2099-04-05T20:00",
    );

    await user.clear(screen.getByLabelText("Ticket price (INR)"));
    await user.type(screen.getByLabelText("Ticket price (INR)"), "110.00");
    await user.click(screen.getByRole("button", { name: "Save event" }));

    expect(onSubmit).toHaveBeenCalledWith({
      mode: "edit",
      event: {
        eventCode: "TECH-1",
        name: "Tech Summit",
        venue: "Main Hall",
        category: "CONFERENCE",
        startsAt,
        ticketPrice: "110.00",
      },
    });
    expect(
      screen.queryByLabelText("Available tickets"),
    ).not.toBeInTheDocument();
  });

  it("shows a validation error when a new event start is not in the future", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<EventForm mode="create" onSubmit={onSubmit} />);
    await user.type(screen.getByLabelText("Event code"), "PAST-1");
    await user.type(screen.getByLabelText("Event name"), "Past Event");
    await user.type(screen.getByLabelText("Venue"), "Main Hall");
    await user.type(screen.getByLabelText("Ticket price (INR)"), "10.00");
    await user.type(screen.getByLabelText("Available tickets"), "1");
    fireEvent.change(screen.getByLabelText("Event start time"), {
      target: { value: "2000-01-01T10:00" },
    });

    await user.click(screen.getByRole("button", { name: "Create event" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Choose a future event start time.",
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("exposes server errors and pending state accessibly", () => {
    render(
      <EventForm
        error="An event with this code already exists."
        isSubmitting
        mode="create"
        onSubmit={vi.fn()}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "An event with this code already exists.",
    );
    expect(
      screen.getByRole("button", { name: "Creating event..." }),
    ).toBeDisabled();
  });
});
