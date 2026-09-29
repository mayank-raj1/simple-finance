import {
  collection,
  doc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  serverTimestamp,
} from "@/lib/firebase/firestore";
import { db as getDb } from "../firebase/config";
import { Rule, RuleFormData } from "../types/rule";

// Get the rules collection reference for a user
function getRulesRef(userId: string) {
  return collection(getDb(), "users", userId, "rules");
}

// Get all rules for a user (ordered by priority)
export async function getRules(userId: string): Promise<Rule[]> {
  const rulesRef = getRulesRef(userId);
  const q = query(rulesRef, orderBy("order", "asc"));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as Rule[];
}

// Create a new rule
export async function createRule(
  userId: string,
  data: RuleFormData
): Promise<string> {
  const rulesRef = getRulesRef(userId);

  // Get the current highest order
  const rules = await getRules(userId);
  const maxOrder = rules.reduce((max, rule) => Math.max(max, rule.order), 0);

  const docRef = await addDoc(rulesRef, {
    ...data,
    order: maxOrder + 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

// Update a rule
export async function updateRule(
  userId: string,
  ruleId: string,
  data: Partial<RuleFormData>
): Promise<void> {
  const ruleRef = doc(getDb(), "users", userId, "rules", ruleId);
  await updateDoc(ruleRef, {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

// Delete a rule
export async function deleteRule(
  userId: string,
  ruleId: string
): Promise<void> {
  const ruleRef = doc(getDb(), "users", userId, "rules", ruleId);
  await deleteDoc(ruleRef);
}

// Toggle rule enabled state
export async function toggleRule(
  userId: string,
  ruleId: string,
  enabled: boolean
): Promise<void> {
  const ruleRef = doc(getDb(), "users", userId, "rules", ruleId);
  await updateDoc(ruleRef, {
    enabled,
    updatedAt: serverTimestamp(),
  });
}
