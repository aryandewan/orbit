"use client";

import { Button } from "@/components/ui/button";
import { ErrorNote } from "@/components/ui/field";
import { useServerAction } from "@/hooks/use-server-action";
import { chooseInstagramAccount } from "../actions";

export function ChooseAccount({ accounts, from }: { accounts: { id: string; username: string }[]; from: "onboarding" | "settings" }) {
  const { run, pending, problem } = useServerAction(chooseInstagramAccount);
  if (accounts.length === 0) return <p className="text-muted-foreground">That list has expired. Connect again to see your accounts.</p>;
  return (
    <>
      <ul className="grid gap-2">
        {accounts.map((account) => (
          <li key={account.id} className="flex items-center justify-between gap-4 rounded-2xl bg-muted py-2.5 pr-2.5 pl-4">
            <span className="min-w-0 font-medium break-words">@{account.username}</span>
            <Button size="sm" disabled={pending} onClick={() => run({ id: account.id, from })} aria-label={`Use @${account.username}`}>
              Use this one
            </Button>
          </li>
        ))}
      </ul>
      {problem ? <ErrorNote>{problem.message}</ErrorNote> : null}
    </>
  );
}
