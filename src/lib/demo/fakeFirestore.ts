/**
 * Minimal in-memory implementation of the subset of the Firebase modular Firestore API
 * used by this app's client code. Used only in demo mode (see `@/lib/firebase/firestore`).
 *
 * Semantics intentionally mirror Firestore where the app depends on them:
 * - `Timestamp` is the real Firestore class, so `instanceof Timestamp` checks keep working.
 * - Writes convert `Date` → `Timestamp`, resolve `serverTimestamp()` / `increment()` sentinels,
 *   and drop `undefined` fields.
 * - Queries apply all `where` filters, then `orderBy` (docs missing an ordered field are
 *   excluded, ties broken by document id), then `limit` — regardless of constraint order.
 * - `updateDoc` / batch `update` fail when the document does not exist.
 * - Reads return deep copies, so callers cannot mutate stored state.
 */
import { Timestamp } from "firebase/firestore";

export { Timestamp };

export type DocumentData = Record<string, unknown>;

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export class FakeFirestoreError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "FirebaseError";
    this.code = code;
  }
}

// ---------------------------------------------------------------------------
// Field value sentinels
// ---------------------------------------------------------------------------

class FieldValueSentinel {
  constructor(
    readonly kind: "serverTimestamp" | "increment" | "deleteField",
    readonly operand: number = 0
  ) {}
}

export function serverTimestamp(): FieldValueSentinel {
  return new FieldValueSentinel("serverTimestamp");
}

export function increment(n: number): FieldValueSentinel {
  return new FieldValueSentinel("increment", n);
}

export function deleteField(): FieldValueSentinel {
  return new FieldValueSentinel("deleteField");
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export interface FakeStoreChange {
  collectionPaths: Set<string>;
}

type StoreListener = (change: FakeStoreChange) => void;

/** Documents grouped by collection path: `users/u1/transactions` → (docId → data). */
export class FakeStore {
  private readonly collections = new Map<string, Map<string, DocumentData>>();
  private readonly listeners = new Set<StoreListener>();

  getDoc(docPath: string): DocumentData | undefined {
    const { collectionPath, id } = splitDocPath(docPath);
    return this.collections.get(collectionPath)?.get(id);
  }

  listCollection(collectionPath: string): Array<[string, DocumentData]> {
    const collection = this.collections.get(collectionPath);
    return collection ? Array.from(collection.entries()) : [];
  }

  /** Raw write without notification. Callers must invoke `notify`. */
  writeRaw(docPath: string, data: DocumentData | null): void {
    const { collectionPath, id } = splitDocPath(docPath);
    if (data === null) {
      const collection = this.collections.get(collectionPath);
      collection?.delete(id);
      if (collection && collection.size === 0) {
        this.collections.delete(collectionPath);
      }
      return;
    }
    let collection = this.collections.get(collectionPath);
    if (!collection) {
      collection = new Map();
      this.collections.set(collectionPath, collection);
    }
    collection.set(id, data);
  }

  subscribe(listener: StoreListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  notify(change: FakeStoreChange): void {
    for (const listener of Array.from(this.listeners)) {
      listener(change);
    }
  }

  clear(): void {
    const collectionPaths = new Set(this.collections.keys());
    this.collections.clear();
    this.notify({ collectionPaths });
  }

  /** JSON-safe snapshot of the whole store (Timestamps encoded). */
  serialize(): SerializedFakeStore {
    const collections: SerializedFakeStore["collections"] = {};
    for (const [collectionPath, docs] of this.collections) {
      const encodedDocs: Record<string, unknown> = {};
      for (const [id, data] of docs) {
        encodedDocs[id] = encodeValue(data);
      }
      collections[collectionPath] = encodedDocs;
    }
    return { collections };
  }

  load(serialized: SerializedFakeStore): void {
    this.collections.clear();
    for (const [collectionPath, docs] of Object.entries(serialized.collections)) {
      const map = new Map<string, DocumentData>();
      for (const [id, data] of Object.entries(docs)) {
        map.set(id, decodeValue(data) as DocumentData);
      }
      this.collections.set(collectionPath, map);
    }
    this.notify({ collectionPaths: new Set(this.collections.keys()) });
  }
}

export interface SerializedFakeStore {
  collections: Record<string, Record<string, unknown>>;
}

function encodeValue(value: unknown): unknown {
  if (value instanceof Timestamp) {
    return { __ts: [value.seconds, value.nanoseconds] };
  }
  if (Array.isArray(value)) {
    return value.map(encodeValue);
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value)) {
      out[key] = encodeValue(inner);
    }
    return out;
  }
  return value;
}

function decodeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(decodeValue);
  }
  if (isPlainObject(value)) {
    const ts = (value as { __ts?: unknown }).__ts;
    if (Array.isArray(ts) && ts.length === 2 && Object.keys(value).length === 1) {
      return new Timestamp(Number(ts[0]), Number(ts[1]));
    }
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value)) {
      out[key] = decodeValue(inner);
    }
    return out;
  }
  return value;
}

// ---------------------------------------------------------------------------
// Firestore instance & references
// ---------------------------------------------------------------------------

export class FakeFirestore {
  readonly type = "firestore" as const;

  constructor(readonly store: FakeStore) {}
}

export class FakeDocumentReference {
  readonly type = "document" as const;

  constructor(
    readonly firestore: FakeFirestore,
    readonly path: string
  ) {}

  get id(): string {
    return lastSegment(this.path);
  }

  get parent(): FakeCollectionReference {
    return new FakeCollectionReference(this.firestore, splitDocPath(this.path).collectionPath);
  }
}

type Constraint =
  | { type: "where"; field: string; op: WhereFilterOp; value: unknown }
  | { type: "orderBy"; field: string; direction: "asc" | "desc" }
  | { type: "limit"; count: number };

export class FakeQuery {
  readonly type: "query" | "collection" = "query";

  constructor(
    readonly firestore: FakeFirestore,
    readonly collectionPath: string,
    readonly constraints: readonly Constraint[] = []
  ) {}
}

export class FakeCollectionReference extends FakeQuery {
  override readonly type = "collection" as const;

  constructor(firestore: FakeFirestore, readonly path: string) {
    super(firestore, path, []);
  }

  get id(): string {
    return lastSegment(this.path);
  }

  get parent(): FakeDocumentReference | null {
    const segments = this.path.split("/");
    if (segments.length < 2) return null;
    return new FakeDocumentReference(this.firestore, segments.slice(0, -1).join("/"));
  }
}

type RefParent = FakeFirestore | FakeCollectionReference | FakeDocumentReference;

function normalizeSegments(segments: string[]): string[] {
  const out: string[] = [];
  for (const segment of segments) {
    for (const part of String(segment).split("/")) {
      if (part.length === 0) {
        throw new FakeFirestoreError("invalid-argument", `Invalid path segment in "${segments.join("/")}".`);
      }
      out.push(part);
    }
  }
  return out;
}

function parentPathAndFirestore(parent: RefParent): { firestore: FakeFirestore; base: string[] } {
  if (parent instanceof FakeFirestore) {
    return { firestore: parent, base: [] };
  }
  return { firestore: parent.firestore, base: parent.path.split("/") };
}

export function collection(parent: RefParent, ...pathSegments: string[]): FakeCollectionReference {
  const { firestore, base } = parentPathAndFirestore(parent);
  const segments = [...base, ...normalizeSegments(pathSegments)];
  if (segments.length % 2 !== 1) {
    throw new FakeFirestoreError(
      "invalid-argument",
      `Collection references must have an odd number of segments, got "${segments.join("/")}".`
    );
  }
  return new FakeCollectionReference(firestore, segments.join("/"));
}

export function doc(parent: RefParent, ...pathSegments: string[]): FakeDocumentReference {
  const { firestore, base } = parentPathAndFirestore(parent);
  const extra = pathSegments.length === 0 && parent instanceof FakeCollectionReference
    ? [generateAutoId()]
    : normalizeSegments(pathSegments);
  const segments = [...base, ...extra];
  if (segments.length === 0 || segments.length % 2 !== 0) {
    throw new FakeFirestoreError(
      "invalid-argument",
      `Document references must have an even number of segments, got "${segments.join("/")}".`
    );
  }
  return new FakeDocumentReference(firestore, segments.join("/"));
}

const AUTO_ID_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

export function generateAutoId(): string {
  let id = "";
  for (let i = 0; i < 20; i += 1) {
    id += AUTO_ID_CHARS.charAt(Math.floor(Math.random() * AUTO_ID_CHARS.length));
  }
  return id;
}

// ---------------------------------------------------------------------------
// Query constraints
// ---------------------------------------------------------------------------

export type WhereFilterOp =
  | "<"
  | "<="
  | "=="
  | "!="
  | ">="
  | ">"
  | "array-contains"
  | "in"
  | "array-contains-any"
  | "not-in";

export function where(field: string, op: WhereFilterOp, value: unknown): Constraint {
  return { type: "where", field, op, value };
}

export function orderBy(field: string, direction: "asc" | "desc" = "asc"): Constraint {
  return { type: "orderBy", field, direction };
}

export function limit(count: number): Constraint {
  return { type: "limit", count };
}

export function query(base: FakeQuery, ...constraints: Constraint[]): FakeQuery {
  return new FakeQuery(base.firestore, base.collectionPath, [...base.constraints, ...constraints]);
}

// ---------------------------------------------------------------------------
// Snapshots
// ---------------------------------------------------------------------------

export class FakeDocumentSnapshot {
  constructor(
    readonly ref: FakeDocumentReference,
    private readonly raw: DocumentData | undefined
  ) {}

  get id(): string {
    return this.ref.id;
  }

  exists(): boolean {
    return this.raw !== undefined;
  }

  data(): DocumentData | undefined {
    return this.raw === undefined ? undefined : (cloneValue(this.raw) as DocumentData);
  }

  get(field: string): unknown {
    return this.raw === undefined ? undefined : cloneValue(getField(this.raw, field));
  }
}

export class FakeQueryDocumentSnapshot extends FakeDocumentSnapshot {
  override data(): DocumentData {
    return super.data() as DocumentData;
  }
}

export class FakeQuerySnapshot {
  constructor(
    readonly query: FakeQuery,
    readonly docs: FakeQueryDocumentSnapshot[]
  ) {}

  get size(): number {
    return this.docs.length;
  }

  get empty(): boolean {
    return this.docs.length === 0;
  }

  forEach(callback: (doc: FakeQueryDocumentSnapshot) => void): void {
    this.docs.forEach(callback);
  }

  docChanges(): [] {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

/** Yield to the event loop so callers observe async behaviour similar to the real SDK. */
function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export function runQuery(q: FakeQuery): FakeQuerySnapshot {
  const store = q.firestore.store;
  let entries = store.listCollection(q.collectionPath);

  const filters = q.constraints.filter(
    (c): c is Extract<Constraint, { type: "where" }> => c.type === "where"
  );
  const orderings = q.constraints.filter(
    (c): c is Extract<Constraint, { type: "orderBy" }> => c.type === "orderBy"
  );
  const limits = q.constraints.filter(
    (c): c is Extract<Constraint, { type: "limit" }> => c.type === "limit"
  );

  for (const filter of filters) {
    entries = entries.filter(([, data]) => matchesFilter(data, filter));
  }

  // Firestore excludes documents that do not contain an ordered field.
  for (const ordering of orderings) {
    entries = entries.filter(([, data]) => getField(data, ordering.field) !== undefined);
  }

  entries.sort(([idA, a], [idB, b]) => {
    for (const ordering of orderings) {
      const cmp = compareValues(getField(a, ordering.field), getField(b, ordering.field));
      if (cmp !== 0) return ordering.direction === "desc" ? -cmp : cmp;
    }
    return idA < idB ? -1 : idA > idB ? 1 : 0;
  });

  if (limits.length > 0) {
    const count = limits[limits.length - 1].count;
    entries = entries.slice(0, Math.max(0, count));
  }

  const docs = entries.map(
    ([id, data]) =>
      new FakeQueryDocumentSnapshot(
        new FakeDocumentReference(q.firestore, `${q.collectionPath}/${id}`),
        data
      )
  );

  return new FakeQuerySnapshot(q, docs);
}

export async function getDocs(q: FakeQuery): Promise<FakeQuerySnapshot> {
  await tick();
  return runQuery(q);
}

export async function getDoc(ref: FakeDocumentReference): Promise<FakeDocumentSnapshot> {
  await tick();
  return new FakeDocumentSnapshot(ref, ref.firestore.store.getDoc(ref.path));
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

type WriteOp =
  | { kind: "set"; ref: FakeDocumentReference; data: DocumentData; merge: boolean }
  | { kind: "update"; ref: FakeDocumentReference; data: DocumentData }
  | { kind: "delete"; ref: FakeDocumentReference };

function applyWrite(store: FakeStore, op: WriteOp, now: Timestamp): void {
  const existing = store.getDoc(op.ref.path);

  if (op.kind === "delete") {
    store.writeRaw(op.ref.path, null);
    return;
  }

  if (op.kind === "update") {
    if (!existing) {
      throw new FakeFirestoreError("not-found", `No document to update: ${op.ref.path}`);
    }
    store.writeRaw(op.ref.path, applyFieldUpdates(existing, op.data, now));
    return;
  }

  if (op.merge && existing) {
    store.writeRaw(op.ref.path, mergeData(existing, op.data, now));
    return;
  }

  store.writeRaw(op.ref.path, mergeData({}, op.data, now));
}

function commitWrites(firestore: FakeFirestore, ops: WriteOp[]): void {
  const store = firestore.store;
  const now = Timestamp.now();
  const collectionPaths = new Set<string>();

  // Validate first so a failing batch applies nothing (atomic like Firestore).
  const simulated = new Set<string>();
  for (const op of ops) {
    const path = op.ref.path;
    if (op.kind === "update" && !store.getDoc(path) && !simulated.has(path)) {
      throw new FakeFirestoreError("not-found", `No document to update: ${path}`);
    }
    if (op.kind === "set") simulated.add(path);
    if (op.kind === "delete") simulated.delete(path);
  }

  for (const op of ops) {
    applyWrite(store, op, now);
    collectionPaths.add(splitDocPath(op.ref.path).collectionPath);
  }

  store.notify({ collectionPaths });
}

export interface SetOptions {
  merge?: boolean;
}

export async function setDoc(
  ref: FakeDocumentReference,
  data: DocumentData,
  options?: SetOptions
): Promise<void> {
  await tick();
  commitWrites(ref.firestore, [{ kind: "set", ref, data, merge: Boolean(options?.merge) }]);
}

export async function addDoc(
  collectionRef: FakeCollectionReference,
  data: DocumentData
): Promise<FakeDocumentReference> {
  const ref = doc(collectionRef);
  await setDoc(ref, data);
  return ref;
}

export async function updateDoc(ref: FakeDocumentReference, data: DocumentData): Promise<void> {
  await tick();
  commitWrites(ref.firestore, [{ kind: "update", ref, data }]);
}

export async function deleteDoc(ref: FakeDocumentReference): Promise<void> {
  await tick();
  commitWrites(ref.firestore, [{ kind: "delete", ref }]);
}

export class FakeWriteBatch {
  private readonly ops: WriteOp[] = [];
  private committed = false;

  constructor(private readonly firestore: FakeFirestore) {}

  set(ref: FakeDocumentReference, data: DocumentData, options?: SetOptions): this {
    this.ops.push({ kind: "set", ref, data, merge: Boolean(options?.merge) });
    return this;
  }

  update(ref: FakeDocumentReference, data: DocumentData): this {
    this.ops.push({ kind: "update", ref, data });
    return this;
  }

  delete(ref: FakeDocumentReference): this {
    this.ops.push({ kind: "delete", ref });
    return this;
  }

  async commit(): Promise<void> {
    if (this.committed) {
      throw new FakeFirestoreError("failed-precondition", "A write batch can only be committed once.");
    }
    this.committed = true;
    await tick();
    commitWrites(this.firestore, this.ops);
  }
}

export function writeBatch(firestore: FakeFirestore): FakeWriteBatch {
  return new FakeWriteBatch(firestore);
}

// ---------------------------------------------------------------------------
// Realtime listeners
// ---------------------------------------------------------------------------

type SnapshotObserver<T> = {
  next?: (snapshot: T) => void;
  error?: (error: Error) => void;
};

export function onSnapshot(
  target: FakeQuery | FakeDocumentReference,
  onNextOrObserver:
    | ((snapshot: FakeQuerySnapshot & FakeDocumentSnapshot) => void)
    | SnapshotObserver<FakeQuerySnapshot & FakeDocumentSnapshot>,
  onError?: (error: Error) => void
): () => void {
  const observer: SnapshotObserver<FakeQuerySnapshot | FakeDocumentSnapshot> =
    typeof onNextOrObserver === "function"
      ? { next: onNextOrObserver as (s: FakeQuerySnapshot | FakeDocumentSnapshot) => void, error: onError }
      : (onNextOrObserver as SnapshotObserver<FakeQuerySnapshot | FakeDocumentSnapshot>);

  const isDocument = target instanceof FakeDocumentReference;
  const watchedCollection = isDocument
    ? splitDocPath(target.path).collectionPath
    : (target as FakeQuery).collectionPath;
  let active = true;

  const emit = () => {
    if (!active) return;
    try {
      const snapshot = isDocument
        ? new FakeDocumentSnapshot(target, target.firestore.store.getDoc(target.path))
        : runQuery(target as FakeQuery);
      observer.next?.(snapshot);
    } catch (error) {
      observer.error?.(error as Error);
    }
  };

  const unsubscribeStore = target.firestore.store.subscribe((change) => {
    if (change.collectionPaths.has(watchedCollection)) {
      setTimeout(emit, 0);
    }
  });

  setTimeout(emit, 0);

  return () => {
    active = false;
    unsubscribeStore();
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function splitDocPath(docPath: string): { collectionPath: string; id: string } {
  const index = docPath.lastIndexOf("/");
  if (index <= 0) {
    throw new FakeFirestoreError("invalid-argument", `Invalid document path "${docPath}".`);
  }
  return { collectionPath: docPath.slice(0, index), id: docPath.slice(index + 1) };
}

function lastSegment(path: string): string {
  const index = path.lastIndexOf("/");
  return index === -1 ? path : path.slice(index + 1);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function cloneValue(value: unknown): unknown {
  if (value instanceof Timestamp) return value;
  if (Array.isArray(value)) return value.map(cloneValue);
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value)) {
      out[key] = cloneValue(inner);
    }
    return out;
  }
  return value;
}

function getField(data: DocumentData, fieldPath: string): unknown {
  let current: unknown = data;
  for (const part of fieldPath.split(".")) {
    if (!isPlainObject(current)) return undefined;
    current = current[part];
  }
  return current;
}

/** Normalise a value for storage: Date → Timestamp, drop undefined, clone. */
function normalizeValue(value: unknown, existing: unknown, now: Timestamp): unknown {
  if (value instanceof FieldValueSentinel) {
    if (value.kind === "serverTimestamp") return now;
    if (value.kind === "increment") {
      return (typeof existing === "number" ? existing : 0) + value.operand;
    }
    return undefined; // deleteField
  }
  if (value instanceof Timestamp) return value;
  if (value instanceof Date) return Timestamp.fromDate(value);
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => normalizeValue(item, undefined, now));
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value)) {
      if (inner === undefined) continue;
      const normalized = normalizeValue(inner, undefined, now);
      if (normalized !== undefined) out[key] = normalized;
    }
    return out;
  }
  if (value !== null && typeof value === "object") {
    // Unknown class instances (e.g. refs) are stored as-is.
    return value;
  }
  return value;
}

/** Deep merge used by `setDoc` (with and without merge). Nested maps are merged. */
function mergeData(existing: DocumentData, incoming: DocumentData, now: Timestamp): DocumentData {
  const out = cloneValue(existing) as DocumentData;
  for (const [key, value] of Object.entries(incoming)) {
    if (value === undefined) continue;
    if (value instanceof FieldValueSentinel && value.kind === "deleteField") {
      delete out[key];
      continue;
    }
    if (isPlainObject(value) && isPlainObject(out[key])) {
      out[key] = mergeData(out[key] as DocumentData, value, now);
      continue;
    }
    out[key] = normalizeValue(value, out[key], now);
  }
  return out;
}

/** `updateDoc` semantics: top-level keys (or dotted paths) replace values. */
function applyFieldUpdates(existing: DocumentData, updates: DocumentData, now: Timestamp): DocumentData {
  const out = cloneValue(existing) as DocumentData;
  for (const [fieldPath, value] of Object.entries(updates)) {
    if (value === undefined) continue;
    const parts = fieldPath.split(".");
    let container: Record<string, unknown> = out;
    for (const part of parts.slice(0, -1)) {
      if (!isPlainObject(container[part])) container[part] = {};
      container = container[part] as Record<string, unknown>;
    }
    const leaf = parts[parts.length - 1];
    if (value instanceof FieldValueSentinel && value.kind === "deleteField") {
      delete container[leaf];
      continue;
    }
    container[leaf] = normalizeValue(value, container[leaf], now);
  }
  return out;
}

function typeRank(value: unknown): number {
  if (value === null) return 0;
  if (typeof value === "boolean") return 1;
  if (typeof value === "number") return 2;
  if (value instanceof Timestamp) return 3;
  if (typeof value === "string") return 4;
  if (Array.isArray(value)) return 6;
  return 7;
}

export function compareValues(a: unknown, b: unknown): number {
  const rankA = typeRank(a);
  const rankB = typeRank(b);
  if (rankA !== rankB) return rankA - rankB;

  if (a instanceof Timestamp && b instanceof Timestamp) {
    return a.seconds - b.seconds || a.nanoseconds - b.nanoseconds;
  }
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);
  if (typeof a === "string" && typeof b === "string") return a < b ? -1 : a > b ? 1 : 0;
  if (Array.isArray(a) && Array.isArray(b)) {
    for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
      const cmp = compareValues(a[i], b[i]);
      if (cmp !== 0) return cmp;
    }
    return a.length - b.length;
  }
  return 0;
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (typeRank(a) !== typeRank(b)) return false;
  if (typeRank(a) === 7) return JSON.stringify(a) === JSON.stringify(b);
  return compareValues(a, b) === 0;
}

function matchesFilter(
  data: DocumentData,
  filter: Extract<Constraint, { type: "where" }>
): boolean {
  const fieldValue = getField(data, filter.field);
  const target = filter.value instanceof Date ? Timestamp.fromDate(filter.value) : filter.value;

  if (fieldValue === undefined) return false;

  switch (filter.op) {
    case "==":
      return valuesEqual(fieldValue, target);
    case "!=":
      return fieldValue !== null && !valuesEqual(fieldValue, target);
    case "<":
    case "<=":
    case ">":
    case ">=": {
      // Range filters only match values of the same type (Firestore semantics).
      if (typeRank(fieldValue) !== typeRank(target)) return false;
      const cmp = compareValues(fieldValue, target);
      if (filter.op === "<") return cmp < 0;
      if (filter.op === "<=") return cmp <= 0;
      if (filter.op === ">") return cmp > 0;
      return cmp >= 0;
    }
    case "in":
      return Array.isArray(target) && target.some((candidate) => valuesEqual(fieldValue, candidate));
    case "not-in":
      return Array.isArray(target) && !target.some((candidate) => valuesEqual(fieldValue, candidate));
    case "array-contains":
      return Array.isArray(fieldValue) && fieldValue.some((item) => valuesEqual(item, target));
    case "array-contains-any":
      return (
        Array.isArray(fieldValue) &&
        Array.isArray(target) &&
        fieldValue.some((item) => target.some((candidate) => valuesEqual(item, candidate)))
      );
    default:
      return false;
  }
}
