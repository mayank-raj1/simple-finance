import { describe, expect, it } from "vitest";
import { Timestamp } from "firebase/firestore";
import {
  FakeFirestore,
  FakeStore,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "./fakeFirestore";

function createDb() {
  return new FakeFirestore(new FakeStore());
}

describe("fakeFirestore", () => {
  it("creates auto-id documents and reads them back as copies", async () => {
    const db = createDb();
    const ref = await addDoc(collection(db, "users", "u1", "tags"), { name: "Food", nested: { a: 1 } });

    expect(ref.id).toHaveLength(20);
    expect(ref.path).toBe(`users/u1/tags/${ref.id}`);

    const snap = await getDoc(ref);
    expect(snap.exists()).toBe(true);
    const data = snap.data()!;
    (data.nested as { a: number }).a = 99;
    expect((await getDoc(ref)).data()!.nested).toEqual({ a: 1 });
  });

  it("resolves serverTimestamp, increment, Date and drops undefined", async () => {
    const db = createDb();
    const ref = doc(db, "users", "u1");
    await setDoc(ref, { count: 1, when: new Date("2026-01-02T00:00:00Z"), skip: undefined, at: serverTimestamp() });
    await updateDoc(ref, { count: increment(2), "settings.flag": true });

    const data = (await getDoc(ref)).data()!;
    expect(data.count).toBe(3);
    expect(data.when).toBeInstanceOf(Timestamp);
    expect(data.at).toBeInstanceOf(Timestamp);
    expect("skip" in data).toBe(false);
    expect(data.settings).toEqual({ flag: true });
  });

  it("deep merges with setDoc merge and fails updateDoc on missing docs", async () => {
    const db = createDb();
    const ref = doc(db, "users/u1");
    await setDoc(ref, { profile: { a: 1, b: 2 }, x: 1 });
    await setDoc(ref, { profile: { b: 3 } }, { merge: true });
    expect((await getDoc(ref)).data()).toEqual({ profile: { a: 1, b: 3 }, x: 1 });

    await expect(updateDoc(doc(db, "users", "missing"), { a: 1 })).rejects.toMatchObject({ code: "not-found" });
  });

  it("applies filters, then ordering, then limit regardless of constraint order", async () => {
    const db = createDb();
    const txRef = collection(db, "users", "u1", "transactions");
    const day = (d: number) => Timestamp.fromDate(new Date(2026, 0, d));
    await setDoc(doc(txRef, "a"), { type: "expense", date: day(1), amount: 10 });
    await setDoc(doc(txRef, "b"), { type: "income", date: day(2), amount: 20 });
    await setDoc(doc(txRef, "c"), { type: "expense", date: day(3), amount: 30 });
    await setDoc(doc(txRef, "d"), { type: "expense", date: day(4), amount: 40 });
    await setDoc(doc(txRef, "nodate"), { type: "expense", amount: 50 });

    const q = query(query(txRef, orderBy("date", "desc")), limit(2), where("type", "==", "expense"));
    expect((await getDocs(q)).docs.map((d) => d.id)).toEqual(["d", "c"]);

    const ranged = query(
      txRef,
      orderBy("date", "desc"),
      where("date", ">=", Timestamp.fromDate(new Date(2026, 0, 2))),
      where("date", "<=", day(3))
    );
    expect((await getDocs(ranged)).docs.map((d) => d.id)).toEqual(["c", "b"]);

    // Documents without an ordered field are excluded (Firestore semantics).
    const all = await getDocs(query(txRef, orderBy("date")));
    expect(all.docs.map((d) => d.id)).not.toContain("nodate");
    expect((await getDocs(txRef)).size).toBe(5);
    expect((await getDocs(query(txRef, limit(1)))).empty).toBe(false);
  });

  it("commits write batches atomically", async () => {
    const db = createDb();
    const ref = doc(db, "users", "u1", "tags", "t1");
    await setDoc(ref, { name: "A" });

    const failing = writeBatch(db);
    failing.update(ref, { name: "B" });
    failing.update(doc(db, "users", "u1", "tags", "missing"), { name: "C" });
    await expect(failing.commit()).rejects.toMatchObject({ code: "not-found" });
    expect((await getDoc(ref)).data()!.name).toBe("A");

    const batch = writeBatch(db);
    batch.set(doc(db, "users", "u1", "tags", "t2"), { name: "Two" });
    batch.update(ref, { name: "B" });
    batch.delete(doc(db, "users", "u1", "tags", "t2"));
    await batch.commit();
    expect((await getDocs(collection(db, "users", "u1", "tags"))).docs.map((d) => d.data().name)).toEqual(["B"]);

    await deleteDoc(ref);
    expect((await getDoc(ref)).exists()).toBe(false);
  });

  it("notifies onSnapshot listeners for queries and documents", async () => {
    const db = createDb();
    const tagsRef = collection(db, "users", "u1", "tags");
    const sizes: number[] = [];
    const names: Array<string | undefined> = [];

    const stopQuery = onSnapshot(query(tagsRef, orderBy("name")), (snap) => sizes.push(snap.size));
    const stopDoc = onSnapshot(doc(tagsRef, "t1"), (snap) => names.push(snap.data()?.name as string | undefined));

    await new Promise((r) => setTimeout(r, 5));
    await setDoc(doc(tagsRef, "t1"), { name: "Food" });
    await new Promise((r) => setTimeout(r, 5));
    stopQuery();
    stopDoc();
    await setDoc(doc(tagsRef, "t2"), { name: "Fun" });
    await new Promise((r) => setTimeout(r, 5));

    expect(sizes).toEqual([0, 1]);
    expect(names).toEqual([undefined, "Food"]);
  });

  it("round-trips through serialization with Timestamps intact", async () => {
    const db = createDb();
    const when = Timestamp.fromDate(new Date("2026-03-04T05:06:07Z"));
    await setDoc(doc(db, "users", "u1", "items", "i1"), { when, list: [when], nested: { when } });

    const restored = new FakeStore();
    restored.load(JSON.parse(JSON.stringify(db.store.serialize())));
    const data = restored.getDoc("users/u1/items/i1")!;
    expect(data.when).toBeInstanceOf(Timestamp);
    expect((data.when as Timestamp).isEqual(when)).toBe(true);
    expect((data.list as Timestamp[])[0]).toBeInstanceOf(Timestamp);
    expect(((data.nested as { when: Timestamp }).when).isEqual(when)).toBe(true);
  });
});
