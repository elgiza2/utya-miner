import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash2, X, ShieldCheck, Send, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AppScreen } from "@/components/gram/AppScreen";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { supabase } from "@/integrations/supabase/client";
import { getWebApp } from "@/lib/telegram";
import { userErrorMessage } from "@/lib/user-errors";
import {
  adminOverview,
  verifyAdminAccount,
  saveAdminTask,
  deleteAdminTask,
  publishDailyPost,
} from "@/lib/lumi-admin.functions";
import type { GramTask } from "@/lib/tasks";
export const Route = createFileRoute("/101")({
  head: () => ({
    meta: [
      { title: "Admin — Utya" },
      { name: "description", content: "Secure Utya task management and statistics." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Admin — Utya" },
      { property: "og:description", content: "Secure Utya task management and statistics." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});
function AdminPage() {
  const [initData, setInitData] = useState(""),
    [signedIn, setSignedIn] = useState(false),
    [draft, setDraft] = useState<GramTask | null>(null),
    [busy, setBusy] = useState(false);
  const client = useQueryClient();
  const overview = useServerFn(adminOverview),
    save = useServerFn(saveAdminTask),
    remove = useServerFn(deleteAdminTask),
    post = useServerFn(publishDailyPost),
    verifyAccount=useServerFn(verifyAdminAccount);
  useEffect(() => {
    setInitData(getWebApp()?.initData ?? "");
    void supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((_event, session) =>
      setSignedIn(Boolean(session)),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  const query = useQuery({
    queryKey: ["lumi-admin", signedIn, Boolean(initData)],
    queryFn: () => overview({ data: { initData } }),
    enabled: signedIn || Boolean(initData),
    retry: false,
    refetchInterval: 30000,
  });
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["lumi-admin"] }),
      client.invalidateQueries({ queryKey: ["lumi-tasks"] }),
    ]);
  };
  const submit = async () => {
    if (!draft) return;
    setBusy(true);
    try {
      await save({ data: { initData, task: draft } });
      setDraft(null);
      await refresh();
      toast.success("Task saved for all users.");
    } catch (error) {
      toast.error(userErrorMessage(error, "Could not save task. Please try again."));
    } finally {
      setBusy(false);
    }
  };
  const tasks = query.data?.tasks ?? [];
  return (
    <AppScreen>
      <header className="mb-5 flex items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Admin</h1>
        <ShieldCheck className="text-primary" />
      </header>
      {!signedIn && !initData && (
        <section className="space-y-4 py-8">
          <p className="text-muted-foreground">
            Open from Telegram as the @lumaeio owner, or sign in with an authorized admin account.
          </p>
          <Button
            variant="outline"
            className="w-full"
            onClick={async () => {
              const result = await lovable.auth.signInWithOAuth("lovable", {
                redirect_uri: window.location.origin + "/101",
              });
              if (result.error)
                toast.error(userErrorMessage(result.error, "Could not sign in. Please try again."));
            }}
          >
            <LovableMark /> Continue with Lovable
          </Button>
          <Button
            variant="outline"
            className="w-full"
            onClick={async () => {
              const result = await lovable.auth.signInWithOAuth("google", {
                redirect_uri: window.location.origin + "/101",
              });
              if (result.error)
                toast.error(userErrorMessage(result.error, "Could not sign in. Please try again."));
            }}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            Continue with Google
          </Button>
        </section>
      )}
      {query.isLoading && <p role="status">Loading admin…</p>}
      {query.error && (
        <div role="alert" className="space-y-3 py-6">
          <p className="text-destructive">
            Couldn't load the admin page. Check your connection and try again.
          </p>
          <Button variant="outline" onClick={() => query.refetch()}>
            <RefreshCw /> Retry
          </Button>
        </div>
      )}
      {query.data && (
        <>
          <section className="grid grid-cols-2 gap-4 border-y border-border py-5">
            {[
              { label: "Payments (all time)", value: query.data.stats.paymentsTotal },
              { label: "Payments (24h)", value: query.data.stats.payments24h },
              { label: "Players", value: query.data.stats.players },
              { label: "Tasks", value: tasks.length },
              { label: "Games played", value: query.data.stats.games },
              { label: "Pending payments", value: query.data.stats.pendingPayments },
              { label: "Posts delivered", value: query.data.stats.posts },
              { label: "Confirmed ads", value: query.data.stats.ads },
            ].map((stat) => (
              <div key={stat.label}>
                <p className="text-xs text-muted-foreground">{stat.label}</p>
                <p className="text-2xl font-bold tabular-nums">{stat.value}</p>
              </div>
            ))}
          </section>
          <div className="flex flex-wrap items-center justify-between gap-3 py-5">
            <p className="text-sm text-muted-foreground">
              {query.data.botLabel} · Bot token{" "}
              {query.data.botConfigured ? "configured" : "missing"}
            </p>
            <Button
              variant="outline"
              disabled={busy || !query.data.botConfigured}
              onClick={async () => {
                setBusy(true);
                try {
                  const result = await post({ data: { initData, launch: true } });
                  toast.success(`${result.sent} sent · ${result.failed} failed`);
                  await refresh();
                } catch (error) {
                  toast.error(
                    userErrorMessage(error, "Could not publish the post. Please try again."),
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Send /> Publish post
            </Button>
          </div>
          <section className="border-y border-border py-5 mb-6">
            <h2 className="text-xl font-bold">Account verification</h2>
            <ul className="divide-y divide-border">{query.data.pendingAccounts.map(player=><li key={player.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{player.first_name}</p><p className="text-xs text-muted-foreground">{player.id}</p></div><Button variant="outline" disabled={busy} onClick={async()=>{if(!window.confirm(`Confirm account verification for ${player.first_name}?`))return;setBusy(true);try{await verifyAccount({data:{initData,playerId:player.id}});await refresh();toast.success("Account verified.");}catch(error){toast.error(userErrorMessage(error,"Could not verify this account. Please try again."));}finally{setBusy(false);}}}><ShieldCheck/>Verify</Button></li>)}</ul>
            <p className="mt-4 text-sm text-muted-foreground">
              Ad confirmation · {query.data.adsConfigured ? "ready" : "ad setup needed"}
            </p>
          </section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold">Tasks</h2>
            <Button
              onClick={() =>
                setDraft({
                  id: crypto.randomUUID(),
                  title: "",
                  handle: "",
                  url: "",
                  kind: "channel",
                })
              }
            >
              <Plus /> New task
            </Button>
          </div>
          {draft && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void submit();
              }}
              className="mb-5 space-y-3 rounded-lg border border-border p-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-bold">
                  {tasks.some((task) => task.id === draft.id) ? "Edit task" : "New task"}
                </h2>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Close"
                  onClick={() => setDraft(null)}
                >
                  <X />
                </Button>
              </div>
              {(["title", "handle", "url"] as const).map((field) => (
                <label key={field} className="block text-sm">
                  <span className="capitalize text-muted-foreground">{field}</span>
                  <input
                    required={field !== "handle"}
                    type={field === "url" ? "url" : "text"}
                    maxLength={field === "url" ? 2048 : 120}
                    value={draft[field]}
                    onChange={(event) => setDraft({ ...draft, [field]: event.target.value })}
                    className="mt-1 h-11 w-full rounded-lg bg-secondary px-3"
                  />
                </label>
              ))}
              <label className="block text-sm">
                Type
                <select
                  value={draft.kind}
                  onChange={(event) =>
                    setDraft({ ...draft, kind: event.target.value as GramTask["kind"] })
                  }
                  className="mt-1 h-11 w-full rounded-lg bg-secondary px-3"
                >
                  <option value="channel">Channel</option>
                  <option value="group">Group</option>
                  <option value="app">App</option>
                </select>
              </label>
              <Button type="submit" disabled={busy} className="w-full">
                {busy ? "Saving…" : "Save task"}
              </Button>
            </form>
          )}
          <ul className="divide-y divide-border">
            {tasks.map((task) => (
              <li key={task.id} className="flex items-center gap-3 py-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{task.title}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {task.handle} · {task.kind}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${task.title}`}
                  onClick={() => setDraft({ ...task, kind: task.kind as GramTask["kind"] })}
                >
                  <Pencil />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={busy}
                  aria-label={`Delete ${task.title}`}
                  onClick={async () => {
                    if (!window.confirm(`Delete ${task.title}?`)) return;
                    setBusy(true);
                    try {
                      await remove({ data: { initData, id: task.id } });
                      await refresh();
                    } catch (error) {
                      toast.error(
                        userErrorMessage(error, "Could not delete the task. Please try again."),
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <Trash2 className="text-destructive" />
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
    </AppScreen>
  );
}
