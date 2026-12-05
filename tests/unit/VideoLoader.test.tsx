import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import VideoLoader from "@/components/VideoLoader/VideoLoader";

describe("VideoLoader", () => {
  it("renders a muted looping video", () => {
    const { container } = render(<VideoLoader />);
    const video = container.querySelector("video");
    expect(video).toBeInTheDocument();
    expect(video).toHaveAttribute("src", "/Video Project.mp4");
    expect(video).toHaveAttribute("loop");
    expect(video).toHaveAttribute("autoplay");
  });

  it("attempts to play the video on mount", () => {
    const playSpy = vi
      .spyOn(window.HTMLMediaElement.prototype, "play")
      .mockResolvedValue(undefined);

    render(<VideoLoader />);

    expect(playSpy).toHaveBeenCalled();
    playSpy.mockRestore();
  });

  it("swallows a rejected play promise", () => {
    const playSpy = vi
      .spyOn(window.HTMLMediaElement.prototype, "play")
      .mockRejectedValue(new Error("autoplay blocked"));

    expect(() => render(<VideoLoader />)).not.toThrow();
    playSpy.mockRestore();
  });
});
