import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import AddSeatsForm from "./AddSeatsForm";

describe("AddSeatsForm", () => {
  it("submits a positive whole number of seats", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<AddSeatsForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText("Seats to add"), "8");
    await user.click(screen.getByRole("button", { name: "Add seats" }));

    expect(onSubmit).toHaveBeenCalledWith(8);
  });

  it("rejects values outside the positive database integer range", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<AddSeatsForm onSubmit={onSubmit} />);
    const input = screen.getByLabelText("Seats to add");

    fireEvent.change(input, { target: { value: "0" } });
    await user.click(screen.getByRole("button", { name: "Add seats" }));
    expect(input).toBeInvalid();
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "2147483648" } });
    expect(input).toBeInvalid();
  });

  it("keeps form submission disabled while a request is pending", () => {
    render(<AddSeatsForm isSubmitting onSubmit={vi.fn()} />);
    expect(
      screen.getByRole("button", { name: "Adding seats..." }),
    ).toBeDisabled();
  });
});
