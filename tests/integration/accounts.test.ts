import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { allowForEmail, limits } from "@/lib/security/request";
import { admin, createUser, deleteUsers, visitor, type TestUser } from "../support/db";

const from = vi.hoisted(() => ({ address: "" }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": from.address }) }));

const db = admin();
let owner: TestUser;
const made: string[] = [];

beforeAll(async () => {
  owner = await createUser("session");
});
afterAll(async () => {
  await deleteUsers(owner);
  await Promise.all(made.map((id) => db.auth.admin.deleteUser(id)));
});

describe("signing up with an email someone else typed first", () => {
  const username = `twice-${randomBytes(4).toString("hex")}`;
  const email = `${username}@example.com`;
  const prepare = (name = username) => db.rpc("prepare_sign_up", { p_email: email, p_username: name });
  const signUp = async (password: string) => {
    const { data, error } = await visitor().auth.signUp({ email, password, options: { data: { username, attempt: password } } });
    if (error) throw error;
    made.push(data.user!.id);
    return data.user!;
  };

  it("counts only the latest sign-up, and keeps the address free for it", async () => {
    expect((await prepare()).data).toBe("free");
    const stranger = await signUp("the-strangers-password");
    expect((await db.rpc("username_status", { p_username: username })).data).toBe("taken");
    expect((await prepare()).data).toBe("free");
    const person = await signUp("the-persons-password");
    expect(person.id).not.toBe(stranger.id);
    expect(person.user_metadata.attempt).toBe("the-persons-password");

    await db.auth.admin.updateUserById(person.id, { email_confirm: true });
    expect((await visitor().auth.signInWithPassword({ email, password: "the-strangers-password" })).error?.code).toBe("invalid_credentials");
    expect((await visitor().auth.signInWithPassword({ email, password: "the-persons-password" })).error).toBeNull();
  });
  it("never touches a confirmed account", async () => {
    expect((await prepare()).data).toBe("taken");
    expect((await prepare(`other-${randomBytes(4).toString("hex")}`)).data).toBe("free");
    expect((await visitor().auth.signInWithPassword({ email, password: "the-persons-password" })).error).toBeNull();
  });
});

describe("a session that was ended", () => {
  it("can't change anything, even while its token is still valid", async () => {
    const elsewhere = visitor();
    await elsewhere.auth.signInWithPassword({ email: owner.email, password: owner.password });
    const rename = () => elsewhere.rpc("update_profile_settings", { p_search_indexing: false });
    expect((await rename()).error).toBeNull();
    await owner.db.auth.signOut({ scope: "others" });
    expect((await rename()).error?.code).toBe("42501");
    expect((await owner.db.rpc("update_profile_settings", { p_search_indexing: true })).error).toBeNull();
  });
  it("includes every session after a password reset", async () => {
    // features/auth/actions.ts sets the new password this way.
    const password = `new-${randomUUID()}`;
    expect((await db.auth.admin.updateUserById(owner.id, { password })).error).toBeNull();
    expect((await owner.db.rpc("update_profile_settings", { p_search_indexing: false })).error?.code).toBe("42501");
    expect((await owner.db.auth.refreshSession()).error).not.toBeNull();
    expect((await visitor().auth.signInWithPassword({ email: owner.email, password })).error).toBeNull();
  });
});

describe("changing a password", () => {
  it("needs the current one, even straight at the auth server", async () => {
    const person = await createUser("password");
    made.push(person.id);
    const next = `next-${randomUUID()}`;
    expect((await person.db.auth.updateUser({ password: next })).error).not.toBeNull();
    expect((await person.db.auth.updateUser({ password: next, current_password: "not-it-at-all" })).error).not.toBeNull();
    expect((await person.db.auth.updateUser({ password: next, current_password: person.password })).error).toBeNull();
  });
});

describe("guessing passwords", () => {
  const run = randomBytes(4).toString("hex");
  const tries = async (count: number, each: (n: number) => { address: string; email: string }) => {
    let allowed = 0;
    for (let n = 0; n < count; n += 1) {
      const { address, email } = each(n);
      from.address = `${run}-${address}`;
      if (await allowForEmail("signIn", `${run}-${email}`)) allowed += 1;
    }
    return allowed;
  };

  it("stops one address trying one email", async () => {
    expect(await tries(12, () => ({ address: "a", email: "a@example.com" }))).toBe(limits.signIn.limit);
  });
  it("stops one address trying many emails", async () => {
    expect(await tries(65, (n) => ({ address: "b", email: `b${n}@example.com` }))).toBe(limits.signInFrom.limit);
  });
  it("stops many addresses trying one email", async () => {
    expect(await tries(45, (n) => ({ address: `c${n}`, email: "c@example.com" }))).toBe(limits.signInTo.limit);
  });
});
