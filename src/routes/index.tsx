import { createFileRoute, redirect } from "@tanstack/react-router";

// Rawafed has no public pages: "/" hands over to the signed-in area, whose gate
// sends signed-out visitors to the sign-in page and everyone else to their start page.
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/home" });
  },
});
