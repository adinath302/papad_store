/**
 * `vitest.config.ts` aliases `next/navigation` to `tests/mocks/next-navigation.ts`
 * at runtime, so tests import the mock's helpers from the real module path. These
 * declarations let TypeScript see those helpers without weakening the rest of the
 * module's types.
 */
declare module "next/navigation" {
  import type { Mock } from "vitest";

  export const routerPush: Mock;
  export const routerReplace: Mock;
  export const routerRefresh: Mock;
  export const routerBack: Mock;
  export const routerPrefetch: Mock;

  export function __setPathname(pathname: string): void;
  export function __setSearchParams(search: string): void;
  export function __resetNavigation(): void;
}

export {};
