"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
} from "firebase/firestore";
import { db as getDb } from "@/lib/firebase/config";
import {
  createTag,
  updateTag,
  deleteTag,
} from "@/lib/services/tagService";
import { Tag, TagFormData } from "@/lib/types/tag";

export function useTags() {
  const { user, loading: authLoading } = useAuth();
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!user) {
      setTags([]);
      setLoading(false);
      setError(null);
      return;
    }

    const tagsRef = collection(getDb(), "users", user.uid, "tags");
    const q = query(tagsRef, orderBy("name", "asc"));

    // Set up real-time listener
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const tagsData = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Tag[];
        setTags(tagsData);
        setLoading(false);
        setError(null);
      },
      (err) => {
        console.error("Error fetching tags:", err);
        setError(err as Error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user]);

  const addTag = async (data: TagFormData) => {
    if (!user) throw new Error("Not authenticated");
    await createTag(user.uid, data);
  };

  const editTag = async (id: string, data: Partial<TagFormData>) => {
    if (!user) throw new Error("Not authenticated");
    await updateTag(user.uid, id, data);
  };

  const removeTag = async (id: string) => {
    if (!user) throw new Error("Not authenticated");
    await deleteTag(user.uid, id);
  };

  return {
    tags,
    loading: authLoading || (user ? loading : false),
    error,
    addTag,
    editTag,
    removeTag,
  };
}
