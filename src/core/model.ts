export type Value = string | boolean | number;
export type State = Record<string, Value>;
export type Term = Value | { field: string };
export const ops = [
  "==",
  "!=",
  "<",
  "<=",
  ">",
  ">=",
  "in",
  "and",
  "or",
  "not",
  "implies",
] as const;
export type Op = (typeof ops)[number];
export type Expr = Term | { op: Op; args: Expr[] };
export const f = (field: string) => ({ field });
export const e = (op: Op, ...args: Expr[]): Expr => ({ op, args });
export type Action = {
  id: string;
  actor: string;
  guard: Expr;
  set: Record<string, Term>;
};
export type Policy = { id: string; version: number; rule: Expr };
export type Model = {
  id: string;
  schema: 1;
  domains: Record<string, Value[]>;
  initial: State;
  actors: string[];
  actions: Action[];
  policies: Policy[];
  complete: Expr;
  assumptions: string[];
  unknown: string[];
};
export function requireThat(
  test: unknown,
  message = "Invalid model",
): asserts test {
  if (!test) throw new Error(message);
}
export function shape(
  x: unknown,
  keys: string,
  optional = "",
): asserts x is Record<string, unknown> {
  const required = keys.split(" ").filter(Boolean),
    allowed = required.concat(optional.split(" ").filter(Boolean));
  requireThat(
    x &&
      typeof x === "object" &&
      Object.getPrototypeOf(x) === Object.prototype &&
      required.every((k) => Object.hasOwn(x, k)) &&
      Object.keys(x).every((k) => allowed.includes(k)),
    "Invalid fields",
  );
}
const id = (x: string) =>
  typeof x === "string" &&
  /^[A-Za-z][\w-]{0,47}$/.test(x) &&
  !(x in Object.prototype) &&
  x !== "prototype";
const list = (x: unknown, max: number, min = 1) =>
  Array.isArray(x) && x.length >= min && x.length <= max;
const scalar = (x: unknown) =>
  typeof x === "boolean" ||
  Number.isSafeInteger(x) ||
  (typeof x === "string" && x.length > 0 && x.length <= 80);
function domain(m: Model, t: Term): Value[] {
  if (typeof t === "object") {
    shape(t, "field");
    requireThat(
      Object.hasOwn(m.domains, t.field) && id(t.field),
      "Unknown field",
    );
    return m.domains[t.field];
  }
  requireThat(scalar(t), "Invalid literal");
  return [t];
}
function type(m: Model, x: Expr, count: { n: number }, depth = 0): string {
  requireThat(depth <= 12 && ++count.n <= 1024, "Expression limit");
  requireThat(x !== null, "Invalid expression");
  if (typeof x !== "object" || "field" in x) return typeof domain(m, x)[0];
  shape(x, "op args");
  const { op, args } = x;
  requireThat(ops.includes(op) && list(args, 33), "Unsupported expression");
  const ts = args.map((a) => type(m, a, count, depth + 1));
  const logical = ["and", "or", "not", "implies"].includes(op);
  requireThat(
    op === "not"
      ? args.length === 1
      : ["and", "or", "in"].includes(op)
        ? args.length >= 2
        : args.length === 2,
    "Invalid arity",
  );
  requireThat(
    ts.every((t) => t === (logical ? "boolean" : ts[0])),
    "Operand type",
  );
  if (["<", "<=", ">", ">="].includes(op))
    requireThat(ts[0] === "number", "Expected numbers");
  if (["==", "!=", "in"].includes(op)) {
    if (op === "in")
      requireThat(
        args.slice(1).every((a) => typeof a !== "object"),
        "Expected finite literal list",
      );
    for (const a of args)
      if (typeof a === "object" && "field" in a)
        for (const b of args)
          if (typeof b !== "object")
            requireThat(
              m.domains[a.field].includes(b),
              "Literal outside domain",
            );
  }
  return "boolean";
}
export function validateModel(raw: unknown): asserts raw is Model {
  shape(
    raw,
    "id schema domains initial actors actions policies complete assumptions unknown",
  );
  const m = raw as Model;
  requireThat(
    m.schema === 1 &&
      id(m.id) &&
      list(m.actors, 24) &&
      m.actors.every(id) &&
      new Set(m.actors).size === m.actors.length,
  );
  const fields = Object.keys(m.domains);
  requireThat(list(fields, 48) && fields.every(id));
  shape(m.domains, fields.join(" "));
  shape(m.initial, fields.join(" "));
  for (const k of fields) {
    const d = m.domains[k];
    requireThat(
      list(d, 64) &&
        new Set(d).size === d.length &&
        d.every((v) => scalar(v) && typeof v === typeof d[0]) &&
        d.includes(m.initial[k]),
      "Invalid domain or initial value",
    );
  }
  for (const a of [m.assumptions, m.unknown])
    requireThat(
      list(a, 32, 0) &&
        a.every((s) => typeof s === "string" && s.length <= 240),
    );
  requireThat(list(m.actions, 64, 0) && list(m.policies, 16));
  const ids = new Set<string>(),
    count = { n: 0 };
  const check = (x: Expr) =>
    requireThat(type(m, x, count) === "boolean", "Expected predicate");
  for (const a of m.actions) {
    shape(a, "id actor guard set");
    requireThat(id(a.id) && !ids.has(a.id) && m.actors.includes(a.actor));
    ids.add(a.id);
    check(a.guard);
    shape(a.set, "", fields.join(" "));
    for (const [k, t] of Object.entries(a.set))
      requireThat(
        domain(m, t).every((v) => m.domains[k].includes(v)),
        "Effect outside domain",
      );
  }
  for (const p of m.policies) {
    shape(p, "id version rule");
    requireThat(
      id(p.id) &&
        !ids.has(p.id) &&
        Number.isSafeInteger(p.version) &&
        p.version > 0,
    );
    ids.add(p.id);
    check(p.rule);
  }
  check(m.complete);
  requireThat(JSON.stringify(raw).length <= 48000, "Model too large");
}
export function read(t: Term, s: State) {
  return typeof t === "object" ? s[t.field] : t;
}
export function operate(op: Op, a: Value[]): Value {
  const [l, r] = a;
  switch (op) {
    case "==":
      return l === r;
    case "!=":
      return l !== r;
    case "<":
      return l < r;
    case "<=":
      return l <= r;
    case ">":
      return l > r;
    case ">=":
      return l >= r;
    case "and":
      return a.every(Boolean);
    case "or":
      return a.some(Boolean);
    case "not":
      return !l;
    case "in":
      return a.includes(l, 1);
    case "implies":
      return !l || r;
  }
}
export function evaluate(x: Expr, s: State): Value {
  return typeof x === "object" && "op" in x
    ? operate(
        x.op,
        x.args.map((a) => evaluate(a, s)),
      )
    : read(x, s);
}
export function render(x: Expr): string {
  if (typeof x !== "object") return JSON.stringify(x);
  if ("field" in x) return x.field;
  const parts = x.args.map(render);
  return x.op === "not"
    ? "not " + parts[0]
    : x.op === "in"
      ? parts[0] + " in [" + parts.slice(1).join(", ") + "]"
      : "(" + parts.join(" " + x.op + " ") + ")";
}
export function update(s: State, a: Action): State {
  const next = { ...s };
  for (const [k, t] of Object.entries(a.set)) next[k] = read(t, s);
  return next;
}
export function applyAction(s: State, a: Action) {
  requireThat(evaluate(a.guard, s), "Disabled action");
  return update(s, a);
}
export function canonical(s: State) {
  return JSON.stringify(
    Object.keys(s)
      .sort()
      .map((k) => [k, s[k]]),
  );
}
// Only validated expressions enter the compiler. Closures capture operands, never source code.
export function compile(x: Expr): (s: State) => Value {
  if (typeof x !== "object" || "field" in x) return (s) => read(x, s);
  const parts = x.args.map(compile);
  switch (x.op) {
    case "and":
      return (s) => parts.every((p) => p(s));
    case "or":
      return (s) => parts.some((p) => p(s));
    case "not":
      return (s) => !parts[0](s);
    case "implies":
      return (s) => !parts[0](s) || parts[1](s);
    case "==":
      return (s) => parts[0](s) === parts[1](s);
    case "!=":
      return (s) => parts[0](s) !== parts[1](s);
    default:
      return (s) =>
        operate(
          x.op,
          parts.map((p) => p(s)),
        );
  }
}
