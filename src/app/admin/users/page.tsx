export const dynamic = "force-dynamic";

import { getUsers } from "./actions";
import UsersClient from "./UsersClient";
import { redirect } from "next/navigation";

export default async function UsersAdminPage() {
  const result = await getUsers();

  if (result.error) {
    redirect("/login");
  }

  return (
    <div className="space-y-6 font-sans">
      <UsersClient initialUsers={result.users || []} />
    </div>
  );
}
