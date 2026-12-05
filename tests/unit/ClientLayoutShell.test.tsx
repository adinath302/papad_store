import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import ClientLayoutShell from "@/components/ClientLayoutShell";
import { __setPathname, __resetNavigation } from "next/navigation";

beforeEach(() => {
  __resetNavigation();
});

describe("ClientLayoutShell", () => {
  it("renders the page content", () => {
    render(
      <ClientLayoutShell>
        <p>page content</p>
      </ClientLayoutShell>,
    );
    expect(screen.getByText("page content")).toBeInTheDocument();
  });

  it("renders the navbar and footer on regular pages", () => {
    __setPathname("/products");
    const { container } = render(
      <ClientLayoutShell>
        <p>products page</p>
      </ClientLayoutShell>,
    );
    expect(container.querySelector("header")).toBeInTheDocument();
    expect(container.querySelector("footer")).toBeInTheDocument();
  });

  it("hides the navbar and footer on the login page", () => {
    __setPathname("/login");
    const { container } = render(
      <ClientLayoutShell>
        <p>login page</p>
      </ClientLayoutShell>,
    );
    expect(container.querySelector("header")).not.toBeInTheDocument();
    expect(container.querySelector("footer")).not.toBeInTheDocument();
  });

  it("hides the navbar and footer on the signup page", () => {
    __setPathname("/signup");
    const { container } = render(
      <ClientLayoutShell>
        <p>signup page</p>
      </ClientLayoutShell>,
    );
    expect(container.querySelector("header")).not.toBeInTheDocument();
    expect(container.querySelector("footer")).not.toBeInTheDocument();
  });

  it("provides the cart count context to descendants", () => {
    __setPathname("/");
    render(
      <ClientLayoutShell>
        <p>shop</p>
      </ClientLayoutShell>,
    );
    // The navbar cart button only renders inside CartCountProvider.
    expect(screen.getByRole("button", { name: "Open cart" })).toBeInTheDocument();
  });
});
