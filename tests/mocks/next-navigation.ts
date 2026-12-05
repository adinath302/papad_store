import { vi } from "vitest";

export const routerPush = vi.fn();
export const routerReplace = vi.fn();
export const routerRefresh = vi.fn();
export const routerBack = vi.fn();
export const routerPrefetch = vi.fn();

let pathname = "/";
let search = "";

export function __setPathname(next: string) {
  pathname = next;
}

export function __setSearchParams(next: string) {
  search = next;
}

export function __resetNavigation() {
  pathname = "/";
  search = "";
  routerPush.mockClear();
  routerReplace.mockClear();
  routerRefresh.mockClear();
  routerBack.mockClear();
  routerPrefetch.mockClear();
}

export function useRouter() {
  return {
    push: routerPush,
    replace: routerReplace,
    refresh: routerRefresh,
    back: routerBack,
    prefetch: routerPrefetch,
  };
}

export function usePathname() {
  return pathname;
}

export function useSearchParams() {
  return new URLSearchParams(search);
}

export function useParams() {
  return {};
}

export function redirect(url: string): never {
  throw new Error(`NEXT_REDIRECT:${url}`);
}

export function notFound(): never {
  throw new Error("NEXT_NOT_FOUND");
}
