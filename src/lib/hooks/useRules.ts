"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
} from "@/lib/firebase/firestore";
import { db as getDb } from "@/lib/firebase/config";
import {
  createRule,
  updateRule,
  deleteRule,
  toggleRule,
} from "@/lib/services/ruleService";
import { Rule, RuleFormData } from "@/lib/types/rule";

export function useRules() {
  const { user, loading: authLoading } = useAuth();
  const [rules, setRules] = useState<Rule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!user) {
      return;
    }

    const rulesRef = collection(getDb(), "users", user.uid, "rules");
    const q = query(rulesRef, orderBy("order", "asc"));

    // Set up real-time listener
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const rulesData = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Rule[];
        setRules(rulesData);
        setLoading(false);
        setError(null);
      },
      (err) => {
        console.error("Error fetching rules:", err);
        setError(err as Error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user]);

  const addRule = async (data: RuleFormData) => {
    if (!user) throw new Error("Not authenticated");
    await createRule(user.uid, data);
  };

  const editRule = async (id: string, data: Partial<RuleFormData>) => {
    if (!user) throw new Error("Not authenticated");
    await updateRule(user.uid, id, data);
  };

  const removeRule = async (id: string) => {
    if (!user) throw new Error("Not authenticated");
    await deleteRule(user.uid, id);
  };

  const toggleRuleEnabled = async (id: string, enabled: boolean) => {
    if (!user) throw new Error("Not authenticated");
    await toggleRule(user.uid, id, enabled);
  };

  return {
    rules,
    loading: authLoading || (user ? loading : false),
    error,
    addRule,
    editRule,
    removeRule,
    toggleRuleEnabled,
  };
}
