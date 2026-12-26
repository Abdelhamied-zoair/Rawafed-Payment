import { describe, expect, it } from "vitest";

import { accountChangeError, assignableRoles, canOpen, landingFor } from "@/lib/access";

describe("who may create accounts", () => {
  it("lets only managers hand out roles", () => {
    expect(assignableRoles("user")).toEqual([]);
    expect(assignableRoles("approver")).toEqual([]);
    expect(assignableRoles("admin")).toEqual(["user", "approver"]);
    expect(assignableRoles("superuser")).toEqual(["superuser", "admin", "approver", "user"]);
  });

  it("refuses account changes from suppliers and approvers", () => {
    for (const actorRole of ["user", "approver"] as const) {
      expect(
        accountChangeError({ action: "delete", actorId: "a", actorRole, targetId: "b", targetRole: "user", otherSuperusers: 1 }),
      ).not.toBeNull();
    }
  });

  it("protects manager accounts from a plain manager", () => {
    expect(
      accountChangeError({ action: "update", actorId: "a", actorRole: "admin", targetId: "b", targetRole: "superuser", otherSuperusers: 1 }),
    ).not.toBeNull();
    expect(
      accountChangeError({ action: "update", actorId: "a", actorRole: "admin", targetId: "b", targetRole: "user", nextRole: "approver", otherSuperusers: 1 }),
    ).toBeNull();
    expect(
      accountChangeError({ action: "update", actorId: "a", actorRole: "admin", targetId: "b", targetRole: "user", nextRole: "admin", otherSuperusers: 1 }),
    ).not.toBeNull();
  });

  it("keeps at least one system admin and blocks deleting yourself", () => {
    expect(
      accountChangeError({ action: "delete", actorId: "a", actorRole: "superuser", targetId: "a", targetRole: "superuser", otherSuperusers: 1 }),
    ).not.toBeNull();
    expect(
      accountChangeError({ action: "delete", actorId: "a", actorRole: "superuser", targetId: "b", targetRole: "superuser", otherSuperusers: 0 }),
    ).not.toBeNull();
    expect(
      accountChangeError({ action: "delete", actorId: "a", actorRole: "superuser", targetId: "b", targetRole: "superuser", otherSuperusers: 1 }),
    ).toBeNull();
  });
});

describe("pages per role", () => {
  it("shows a supplier only their requests and the new request form", () => {
    expect(canOpen("user", "requests")).toBe(true);
    expect(canOpen("user", "newRequest")).toBe(true);
    for (const page of ["home", "users", "suppliers", "reports", "history", "settings", "newSupplier"] as const) {
      expect(canOpen("user", page)).toBe(false);
    }
    expect(landingFor("user")).toBe("/requests");
  });

  it("shows an approver only the requests", () => {
    expect(canOpen("approver", "requests")).toBe(true);
    expect(canOpen("approver", "newRequest")).toBe(false);
    expect(canOpen("approver", "users")).toBe(false);
    expect(landingFor("approver")).toBe("/requests");
  });

  it("opens user management to managers only", () => {
    expect(canOpen("admin", "users")).toBe(true);
    expect(canOpen("superuser", "users")).toBe(true);
    expect(landingFor("admin")).toBe("/home");
  });
});
