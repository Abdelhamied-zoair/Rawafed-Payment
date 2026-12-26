import { getRouteApi } from "@tanstack/react-router";

const gate = getRouteApi("/_authenticated");

/** The signed-in person, resolved by the sign-in gate before any protected page renders. */
export function useMe() {
  return gate.useRouteContext().me;
}
