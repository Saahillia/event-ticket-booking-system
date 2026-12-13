import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import LoginForm from "./LoginForm.tsx";

describe("LoginForm", () => {
  it("provides labeled credential fields", () => {
    render(<LoginForm onSubmit={vi.fn()} />);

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
  });

  it("submits the entered email and password through its callback", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<LoginForm onSubmit={onSubmit} />);

    await user.type(
      screen.getByLabelText("Email address"),
      "attendee@example.com",
    );
    await user.type(screen.getByLabelText("Password"), "Password123!");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(onSubmit).toHaveBeenCalledWith({
      email: "attendee@example.com",
      password: "Password123!",
    });
  });

  it("announces a generic authentication error", () => {
    render(<LoginForm error="Invalid email or password." onSubmit={vi.fn()} />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Invalid email or password.",
    );
  });

  it("shows a retry error without clearing entered credentials", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<LoginForm onSubmit={vi.fn()} />);
    const email = screen.getByLabelText("Email address");
    const password = screen.getByLabelText("Password");

    await user.type(email, "attendee@example.com");
    await user.type(password, "Password123!");
    rerender(
      <LoginForm
        error="Too many sign-in attempts. Try again shortly."
        onSubmit={vi.fn()}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Too many sign-in attempts. Try again shortly.",
    );
    expect(email).toHaveValue("attendee@example.com");
    expect(password).toHaveValue("Password123!");
  });
});
