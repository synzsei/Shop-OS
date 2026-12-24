import { eq } from 'drizzle-orm'
import type { Tx } from '@/db/client'
import { person } from '@/db/schema'
import { mayApprove } from '@/pin'
import { isIdText, isTime, type Loose } from './entry-values'
import { roleOf, withLogin } from './person'

/**
 * Who gave their PIN at the counter to allow something, and when by the Device's clock. Every entry that needed an
 * approver carries one, and keeps it in a column of its own.
 */
export type Approval = { approvedBy: string; approvedAt: string }

export function isApproval(sent: unknown): sent is Approval {
  const approval = sent as Loose<Approval>
  return isIdText(approval?.approvedBy) && isTime(approval?.approvedAt)
}

/** Whether the Store lets this person approve things. A Device only says who it was, so this is always asked here. */
export async function isByAnApprover(tx: Tx, { approvedBy }: Approval): Promise<boolean> {
  const approver = await tx.query.person.findFirst({ with: withLogin, where: eq(person.id, approvedBy) })
  return approver !== undefined && mayApprove(roleOf(approver))
}
