import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import RegisterForm from "./RegisterForm";

describe("RegisterForm", () => {
  it("provides labeled registration fields without a role selector", () => {
    render(<RegisterForm onSubmit={vi.fn()} />);

    expect(screen.getByLabelText("Email address")).toHaveAttribute(
      "type",
      "email",
    );
    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "type",
      "password",
    );
    expect(screen.getByLabelText("Email address")).toBeRequired();
    expect(screen.getByLabelText("Email address")).toHaveAttribute(
      "maxLength",
      "254",
    );
    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "maxLength",
      "128",
    );
    expect(screen.queryByLabelText(/role/i)).not.toBeInTheDocument();
  });

  it("submits the entered email and password through its callback", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<RegisterForm onSubmit={onSubmit} />);

    await user.type(
      screen.getByLabelText("Email address"),
      "attendee@example.com",
    );
    await user.type(screen.getByLabelText("Password"), "Password123!");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(onSubmit).toHaveBeenCalledWith({
      email: "attendee@example.com",
      password: "Password123!",
    });
  });

  it("provides an accessible generic error and disables submission while pending", () => {
    render(
      <RegisterForm
        error="Unable to create your account."
        isSubmitting
        onSubmit={vi.fn()}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Unable to create your account.",
    );
    expect(
      screen.getByRole("button", { name: "Creating account..." }),
    ).toBeDisabled();
  });

  it("shows a retry error without clearing entered credentials", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<RegisterForm onSubmit={vi.fn()} />);
    const email = screen.getByLabelText("Email address");
    const password = screen.getByLabelText("Password");

    await user.type(email, "attendee@example.com");
    await user.type(password, "Password123!");
    rerender(
      <RegisterForm
        error="Too many registration attempts. Try again shortly."
        onSubmit={vi.fn()}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Too many registration attempts. Try again shortly.",
    );
    expect(email).toHaveValue("attendee@example.com");
    expect(password).toHaveValue("Password123!");
  });

  it("supports revealing the password", async () => {
    const user = userEvent.setup();
    render(<RegisterForm onSubmit={vi.fn()} />);
    const password = screen.getByLabelText("Password");

    await user.click(screen.getByRole("button", { name: "Show password" }));

    expect(password).toHaveAttribute("type", "text");
  });
});
