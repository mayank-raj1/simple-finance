import "server-only";

import { adminDb } from "@/lib/firebase/admin";
import { Rule } from "@/lib/types/rule";

export async function getRulesServer(userId: string): Promise<Rule[]> {
  const snapshot = await adminDb()
    .collection("users")
    .doc(userId)
    .collection("rules")
    .orderBy("order", "asc")
    .get();

  return snapshot.docs.map((ruleDoc) => ({
    id: ruleDoc.id,
    ...ruleDoc.data(),
  })) as Rule[];
}
