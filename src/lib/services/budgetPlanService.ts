import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from "@/lib/firebase/firestore";
import { db as getDb } from "@/lib/firebase/config";
import type { BudgetCutGoal, BudgetPlan } from "@/lib/types/budget";

function getBudgetPlanRef(userId: string, monthKey: string) {
  return doc(getDb(), "users", userId, "budgetPlans", monthKey);
}

export async function getBudgetPlan(
  userId: string,
  monthKey: string
): Promise<BudgetPlan | null> {
  const snapshot = await getDoc(getBudgetPlanRef(userId, monthKey));

  if (!snapshot.exists()) {
    return null;
  }

  return {
    ...snapshot.data(),
    id: snapshot.id,
  } as BudgetPlan;
}

export async function saveBudgetPlan(userId: string, plan: BudgetPlan): Promise<void> {
  const planRef = getBudgetPlanRef(userId, plan.monthKey);
  const existing = await getDoc(planRef);
  const payload: Record<string, unknown> = { ...plan };
  delete payload.id;
  delete payload.createdAt;
  delete payload.updatedAt;

  await setDoc(
    planRef,
    {
      ...payload,
      updatedAt: serverTimestamp(),
      ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
    },
    { merge: true }
  );
}

export async function updateBudgetCutGoal(
  userId: string,
  monthKey: string,
  goalId: string,
  patch: Partial<BudgetCutGoal>
): Promise<void> {
  const planRef = getBudgetPlanRef(userId, monthKey);
  const snapshot = await getDoc(planRef);

  if (!snapshot.exists()) {
    throw new Error("Budget plan not found.");
  }

  const plan = { ...snapshot.data(), id: snapshot.id } as BudgetPlan;
  let updated = false;
  const cutGoals = plan.cutGoals.map((goal) => {
    if (goal.id !== goalId) {
      return goal;
    }

    updated = true;
    return {
      ...goal,
      ...patch,
      id: goal.id,
      categoryId: goal.categoryId,
    };
  });

  if (!updated) {
    throw new Error("Budget cut goal not found.");
  }

  await updateDoc(planRef, {
    cutGoals,
    updatedAt: serverTimestamp(),
  });
}
