import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import TrustMetrics from "@/components/Home/TrustMetrics";

describe("TrustMetrics", () => {
  it("renders all four metric labels", () => {
    render(<TrustMetrics ordersDelivered={100} happyCustomers={50} productsMade={10} />);
    expect(screen.getByText("Orders Delivered")).toBeInTheDocument();
    expect(screen.getByText("Happy Customers")).toBeInTheDocument();
    expect(screen.getByText("Since 1984")).toBeInTheDocument();
    expect(screen.getByText("Products Made")).toBeInTheDocument();
  });

  it("formats the supplied numbers with thousand separators and a plus suffix", () => {
    render(<TrustMetrics ordersDelivered={1200} happyCustomers={3400} productsMade={900} />);
    expect(screen.getByText("1,200+")).toBeInTheDocument();
    expect(screen.getByText("3,400+")).toBeInTheDocument();
    expect(screen.getByText("900+")).toBeInTheDocument();
  });

  it("always shows the fixed heritage figure", () => {
    render(<TrustMetrics ordersDelivered={0} happyCustomers={0} productsMade={0} />);
    expect(screen.getByText("41Years")).toBeInTheDocument();
  });
});
