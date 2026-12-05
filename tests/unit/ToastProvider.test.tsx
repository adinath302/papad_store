import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { ToastProvider, useToast } from "@/components/Toast/ToastProvider";

function Trigger({ message, type }: { message: string; type?: "success" | "error" | "info" }) {
  const { toast } = useToast();
  return <button onClick={() => toast(message, type)}>show toast</button>;
}

function renderWithProvider(ui: React.ReactNode) {
  return render(<ToastProvider>{ui}</ToastProvider>);
}

afterEach(() => {
  vi.useRealTimers();
});

describe("ToastProvider", () => {
  it("renders its children", () => {
    renderWithProvider(<p>child content</p>);
    expect(screen.getByText("child content")).toBeInTheDocument();
  });

  it("does not throw when useToast is used outside a provider", () => {
    function Outside() {
      const { toast } = useToast();
      return <button onClick={() => toast("ignored")}>outside</button>;
    }
    render(<Outside />);
    expect(() => fireEvent.click(screen.getByText("outside"))).not.toThrow();
    expect(screen.queryByText("ignored")).not.toBeInTheDocument();
  });

  it("shows a toast message when triggered", () => {
    renderWithProvider(<Trigger message="Added to cart" type="success" />);
    fireEvent.click(screen.getByRole("button", { name: "show toast" }));
    expect(screen.getByText("Added to cart")).toBeInTheDocument();
  });

  it("removes a toast when its close button is clicked", () => {
    renderWithProvider(<Trigger message="Dismiss me" />);
    fireEvent.click(screen.getByRole("button", { name: "show toast" }));

    const toast = screen.getByText("Dismiss me");
    const closeButton = toast.parentElement?.querySelector("button");
    expect(closeButton).toBeTruthy();
    fireEvent.click(closeButton!);

    expect(screen.queryByText("Dismiss me")).not.toBeInTheDocument();
  });

  it("auto-dismisses a toast after four seconds", () => {
    vi.useFakeTimers();
    renderWithProvider(<Trigger message="Temporary" />);
    fireEvent.click(screen.getByRole("button", { name: "show toast" }));
    expect(screen.getByText("Temporary")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(4100);
    });

    expect(screen.queryByText("Temporary")).not.toBeInTheDocument();
  });

  it("stacks multiple toasts", () => {
    renderWithProvider(
      <>
        <Trigger message="First toast" />
        <Trigger message="Second toast" />
      </>,
    );
    const buttons = screen.getAllByRole("button", { name: "show toast" });
    fireEvent.click(buttons[0]);
    fireEvent.click(buttons[1]);

    expect(screen.getByText("First toast")).toBeInTheDocument();
    expect(screen.getByText("Second toast")).toBeInTheDocument();
  });
});
