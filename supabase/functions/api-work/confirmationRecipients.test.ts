import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts"
import { resolveConfirmationRecipients } from "./confirmationRecipients.ts"

// Minimal fake of the Supabase query builder: every chain resolves to the table's rows.
const fakeClient = (tables: Record<string, any[]>) => ({
  from: (table: string) => {
    const result = { data: tables[table] || [] }
    const chain: any = { select: () => chain, or: () => chain, eq: () => chain, then: (res: any) => res(result) }
    return chain
  },
})

Deno.test("community_consensus exclui executores e quem já confirmou", async () => {
  const client = fakeClient({
    profiles: [{ id: "w" }, { id: "e2" }, { id: "c" }, { id: "m1" }, { id: "m2" }],
    activity_confirmations: [{ user_id: "c" }],
  })
  const ids = await resolveConfirmationRecipients(client, {
    id: "a1", validation_method: "community_consensus", worker_id: "w", executor_ids: ["w", "e2"],
  })
  assertEquals(ids.sort(), ["m1", "m2"])
})

Deno.test("requester_approval notifica solicitante e admins, sem duplicar nem incluir executores", async () => {
  const client = fakeClient({ profiles: [{ id: "req" }, { id: "adm" }, { id: "w" }] })
  const ids = await resolveConfirmationRecipients(client, {
    id: "a1", validation_method: "requester_approval", requester_id: "req", worker_id: "w", executor_ids: ["w"],
  })
  assertEquals(ids.sort(), ["adm", "req"])
})
