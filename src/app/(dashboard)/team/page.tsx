import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ROLE_DESCRIPTIONS, ROLE_LABELS, type Member, type Role } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Avatar } from "@/components/avatar";
import { RoleBadge } from "@/components/role-badge";
import { InviteForm } from "./invite-form";
import { MemberActions } from "./member-actions";

export const metadata = { title: "Team · Zilzal Off Road" };

export default async function TeamPage() {
  const me = await requireMember();
  const supabase = await createClient();
  const { data } = await supabase.from("members").select("*").order("created_at");
  const members = (data ?? []) as Member[];
  const isAdmin = me.role === "admin";

  return (
    <>
      <PageHeader
        title="Team"
        description={isAdmin ? "Invite people and choose what they can do." : "Who's working on the event."}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white lg:col-span-2 dark:border-stone-800 dark:bg-stone-900">
          <ul className="divide-y divide-stone-200 dark:divide-stone-800">
            {members.map((m) => {
              const name = m.full_name ?? m.email;
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-3 p-4">
                  <Avatar name={name} src={m.avatar_url} size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-medium">{name}</span>
                      {m.id === me.id && <span className="text-xs text-stone-500 dark:text-stone-400">(you)</span>}
                      {!m.user_id && (
                        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-500 dark:bg-stone-800">
                          Invited, not signed in yet
                        </span>
                      )}
                    </div>
                    {m.full_name && <div className="truncate text-sm text-stone-500">{m.email}</div>}
                  </div>
                  {isAdmin && m.id !== me.id ? (
                    <MemberActions memberId={m.id} name={name} role={m.role} />
                  ) : (
                    <RoleBadge role={m.role} />
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <div className="space-y-6">
          {isAdmin && (
            <section className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
              <h2 className="mb-1 font-semibold">Invite a teammate</h2>
              <p className="mb-4 text-sm text-stone-500">
                They sign in with Google using this email. Then send them the dashboard link.
              </p>
              <InviteForm />
            </section>
          )}
          <section className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
            <h2 className="mb-3 font-semibold">Roles</h2>
            <dl className="space-y-3 text-sm">
              {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
                <div key={r}>
                  <dt><RoleBadge role={r} /></dt>
                  <dd className="mt-1 text-stone-600 dark:text-stone-400">{ROLE_DESCRIPTIONS[r]}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </>
  );
}
