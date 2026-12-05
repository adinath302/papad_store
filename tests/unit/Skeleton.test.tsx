import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import Shimmer, {
  SkeletonCard,
  SkeletonProductPage,
  SkeletonProfile,
  SkeletonCart,
  SkeletonCheckout,
  SkeletonOrders,
  SkeletonOrderConfirmation,
  SkeletonAdminDashboard,
  SkeletonAddresses,
  SkeletonButton,
  SkeletonText,
  SkeletonPage,
} from "@/components/Skeleton/Skeleton";

const shimmerCount = (container: HTMLElement) =>
  container.querySelectorAll(".animate-\\[shimmer_1\\.8s_ease-in-out_infinite\\]")
    .length;

describe("Skeleton components", () => {
  it("Shimmer applies the custom class and animation layers", () => {
    const { container } = render(<Shimmer className="h-4 w-10" />);
    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toContain("h-4");
    expect(root.className).toContain("w-10");
    expect(shimmerCount(container)).toBe(1);
  });

  it("SkeletonCard renders an image and text placeholders", () => {
    const { container } = render(<SkeletonCard />);
    expect(shimmerCount(container)).toBeGreaterThanOrEqual(5);
  });

  it("SkeletonText renders the requested number of lines", () => {
    const { container } = render(<SkeletonText lines={5} />);
    expect(shimmerCount(container)).toBe(5);
  });

  it("SkeletonText defaults to three lines", () => {
    const { container } = render(<SkeletonText />);
    expect(shimmerCount(container)).toBe(3);
  });

  it("SkeletonCart renders three rows", () => {
    const { container } = render(<SkeletonCart />);
    // 3 rows x (image + 3 text shimmers + action shimmer), plus the heading
    expect(shimmerCount(container)).toBe(16);
  });

  it("SkeletonButton applies its extra classes", () => {
    const { container } = render(<SkeletonButton className="w-40" />);
    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toContain("w-40");
  });

  it.each([
    ["SkeletonProductPage", SkeletonProductPage],
    ["SkeletonProfile", SkeletonProfile],
    ["SkeletonCheckout", SkeletonCheckout],
    ["SkeletonOrders", SkeletonOrders],
    ["SkeletonOrderConfirmation", SkeletonOrderConfirmation],
    ["SkeletonAdminDashboard", SkeletonAdminDashboard],
    ["SkeletonAddresses", SkeletonAddresses],
    ["SkeletonPage", SkeletonPage],
  ])("%s renders shimmer placeholders", (_name, Component) => {
    const { container } = render(<Component />);
    expect(shimmerCount(container)).toBeGreaterThan(0);
  });
});
