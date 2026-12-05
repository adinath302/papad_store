import { describe, it, expect, vi, afterEach } from "vitest";
import { render } from "@testing-library/react";
import ServiceWorkerRegistration from "@/components/ServiceWorkerRegistration";

afterEach(() => {
  // @ts-expect-error - removing the test stub
  delete navigator.serviceWorker;
});

describe("ServiceWorkerRegistration", () => {
  it("registers the service worker on mount", () => {
    const register = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { register },
    });

    const { container } = render(<ServiceWorkerRegistration />);

    expect(register).toHaveBeenCalledWith("/sw.js");
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing and does not throw when service workers are unsupported", () => {
    const { container } = render(<ServiceWorkerRegistration />);
    expect(container).toBeEmptyDOMElement();
  });
});
