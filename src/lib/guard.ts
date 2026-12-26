import { redirect } from "@tanstack/react-router";

import { canOpen, landingFor, type PageKey } from "./access";
import type { Role } from "./rawafed";

/** Route guard: sends a person to their own start page when their role cannot open this one. */
export function requirePage(role: Role, page: PageKey): void {
  if (!canOpen(role, page)) throw redirect({ to: landingFor(role) });
}
