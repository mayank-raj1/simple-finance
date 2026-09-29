/**
 * Firestore entry point for all client code.
 *
 * Import Firestore functions from here instead of `firebase/firestore`. In normal deployments
 * this re-exports the real SDK. When `NEXT_PUBLIC_DEMO_MODE=true`, the same functions are
 * backed by the in-browser fake (`@/lib/demo/fakeFirestore`), so services and hooks work
 * unchanged against seeded demo data.
 *
 * Types and `Timestamp` are always the real SDK exports (the fake uses the real Timestamp class).
 */
import * as realFirestore from "firebase/firestore";
import * as fakeFirestore from "@/lib/demo/fakeFirestore";
import { isDemoMode } from "@/lib/demo/config";

type RealFirestore = typeof realFirestore;
type FirestoreFunctionName =
  | "collection"
  | "doc"
  | "query"
  | "where"
  | "orderBy"
  | "limit"
  | "getDoc"
  | "getDocs"
  | "addDoc"
  | "setDoc"
  | "updateDoc"
  | "deleteDoc"
  | "writeBatch"
  | "onSnapshot"
  | "serverTimestamp"
  | "increment";

/**
 * Resolve the implementation at call time (not import time). This keeps module mocks of
 * `firebase/firestore` in unit tests working even when they only define a subset of exports.
 */
function bind<K extends FirestoreFunctionName>(name: K): RealFirestore[K] {
  return ((...args: unknown[]) => {
    const impl = (isDemoMode ? fakeFirestore : realFirestore) as unknown as Record<
      FirestoreFunctionName,
      (...fnArgs: unknown[]) => unknown
    >;
    return impl[name](...args);
  }) as unknown as RealFirestore[K];
}

export const collection = bind("collection");
export const doc = bind("doc");
export const query = bind("query");
export const where = bind("where");
export const orderBy = bind("orderBy");
export const limit = bind("limit");
export const getDoc = bind("getDoc");
export const getDocs = bind("getDocs");
export const addDoc = bind("addDoc");
export const setDoc = bind("setDoc");
export const updateDoc = bind("updateDoc");
export const deleteDoc = bind("deleteDoc");
export const writeBatch = bind("writeBatch");
export const onSnapshot = bind("onSnapshot");
export const serverTimestamp = bind("serverTimestamp");
export const increment = bind("increment");

export { Timestamp } from "firebase/firestore";
export type {
  CollectionReference,
  DocumentData,
  DocumentReference,
  DocumentSnapshot,
  Firestore,
  Query,
  QueryConstraint,
  QueryDocumentSnapshot,
  QuerySnapshot,
  Unsubscribe,
  WriteBatch,
} from "firebase/firestore";
