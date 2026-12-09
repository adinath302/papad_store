import * as React from "react";

const MOTION_ONLY = new Set([
  "initial",
  "animate",
  "exit",
  "transition",
  "whileHover",
  "whileTap",
  "whileInView",
  "whileFocus",
  "whileDrag",
  "viewport",
  "variants",
  "layout",
  "layoutId",
  "drag",
  "dragConstraints",
  "onAnimationComplete",
  "onAnimationStart",
]);

function stripMotionProps(props: Record<string, unknown>) {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) {
    if (!MOTION_ONLY.has(key)) clean[key] = value;
  }
  return clean;
}

const cache = new Map<string, React.ComponentType<Record<string, unknown>>>();

function componentFor(tag: string) {
  const existing = cache.get(tag);
  if (existing) return existing;

  const Component = (props: Record<string, unknown>) => {
    const { children, ...rest } = props;
    return React.createElement(
      tag,
      stripMotionProps(rest),
      children as React.ReactNode,
    );
  };
  Component.displayName = `motion.${tag}`;
  cache.set(tag, Component);
  return Component;
}

export const motion = new Proxy(
  {},
  {
    get: (_target, tag: string) => componentFor(tag),
  },
) as Record<string, React.ComponentType<Record<string, unknown>>>;

export function AnimatePresence({ children }: { children?: React.ReactNode }) {
  return <>{children}</>;
}

const motionMock = { motion, AnimatePresence };

export default motionMock;
