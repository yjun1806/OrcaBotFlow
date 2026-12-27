// node_modules/zod/v4/core/util.js
function getEnumValues(entries) {
  const numericValues = Object.values(entries).filter((v) => typeof v === "number");
  const values = Object.entries(entries).filter(([k, _]) => numericValues.indexOf(+k) === -1).map(([_, v]) => v);
  return values;
}
function jsonStringifyReplacer(_, value) {
  if (typeof value === "bigint")
    return value.toString();
  return value;
}

class Cached {
  constructor(getter) {
    this._getter = getter;
    this._value = undefined;
  }
  get value() {
    const getter = this._getter;
    if (getter !== undefined) {
      this._value = getter();
      this._getter = undefined;
    }
    return this._value;
  }
}
function cached(getter) {
  return new Cached(getter);
}
function nullish(input) {
  return input === null || input === undefined;
}
function cleanRegex(source) {
  const start = source.startsWith("^") ? 1 : 0;
  const end = source.endsWith("$") ? source.length - 1 : source.length;
  return source.slice(start, end);
}
function assignProp(target, prop, value) {
  Object.defineProperty(target, prop, {
    value,
    writable: true,
    enumerable: true,
    configurable: true
  });
}
function mergeDefs(...defs) {
  const mergedDescriptors = {};
  for (const def of defs) {
    const descriptors = Object.getOwnPropertyDescriptors(def);
    Object.assign(mergedDescriptors, descriptors);
  }
  return Object.defineProperties({}, mergedDescriptors);
}
var captureStackTrace = "captureStackTrace" in Error ? Error.captureStackTrace : (..._args) => {};
function isObject(data) {
  return typeof data === "object" && data !== null && !Array.isArray(data);
}
function isPlainObject(o) {
  if (isObject(o) === false)
    return false;
  const ctor = o.constructor;
  if (ctor === undefined)
    return true;
  if (typeof ctor !== "function")
    return true;
  const prot = ctor.prototype;
  if (isObject(prot) === false)
    return false;
  if (Object.prototype.hasOwnProperty.call(prot, "isPrototypeOf") === false) {
    return false;
  }
  return true;
}
function shallowClone(o) {
  if (isPlainObject(o))
    return { ...o };
  if (Array.isArray(o))
    return [...o];
  if (o instanceof Map)
    return new Map(o);
  if (o instanceof Set)
    return new Set(o);
  return o;
}
var propertyKeyTypes = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function clone(inst, def, params) {
  const cl = new inst._zod.constr(def ?? inst._zod.def);
  if (!def || params?.parent)
    cl._zod.parent = inst;
  return cl;
}
function normalizeParams(_params) {
  const params = _params;
  if (!params)
    return {};
  if (typeof params === "string")
    return { error: () => params };
  if (params?.message !== undefined) {
    if (params?.error !== undefined)
      throw new Error("Cannot specify both `message` and `error` params");
    params.error = params.message;
  }
  delete params.message;
  if (typeof params.error === "string")
    return { ...params, error: () => params.error };
  return params;
}
function optionalKeys(shape) {
  return Object.keys(shape).filter((k) => {
    return shape[k]._zod.optin !== undefined && shape[k]._zod.optout === "optional";
  });
}
var NUMBER_FORMAT_RANGES = /* @__PURE__ */ (() => ({
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-340282346638528860000000000000000000000, 340282346638528860000000000000000000000],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}))();
function aborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex;i < x.issues.length; i++) {
    if (x.issues[i]?.continue !== true) {
      return true;
    }
  }
  return false;
}
function explicitlyAborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex;i < x.issues.length; i++) {
    if (x.issues[i]?.continue === false) {
      return true;
    }
  }
  return false;
}
function prefixIssues(path, issues) {
  return issues.map((iss) => {
    var _a;
    (_a = iss).path ?? (_a.path = []);
    iss.path.unshift(path);
    return iss;
  });
}
function unwrapMessage(message) {
  return typeof message === "string" ? message : message?.message;
}
function sizeCaps(defChecks) {
  const caps = [];
  for (const ch of defChecks ?? []) {
    const d = ch._zod.def;
    if (!/_(length|size)$|_equals$/.test(d.check))
      break;
    const max = d.maximum ?? d.length ?? d.size;
    if (max >= 0)
      caps.push([max, ch]);
  }
  return caps;
}
function attachSchema(issues, start, inst) {
  var _a;
  for (let i = start;i < issues.length; i++) {
    (_a = issues[i]).schema ?? (_a.schema = inst);
  }
}
function finalizeIssue(iss, ctx, config) {
  var _a;
  const traits = iss.inst?._zod?.traits;
  if (traits?.has("$ZodType")) {
    if (traits.has("$ZodCheck"))
      (_a = iss).schema ?? (_a.schema = iss.inst);
    else
      iss.schema = iss.inst;
  }
  const schemaError = iss.schema !== iss.inst ? iss.schema?._zod.def?.error : undefined;
  const message = iss.message ? iss.message : unwrapMessage(iss.inst?._zod.def?.error?.(iss)) ?? unwrapMessage(schemaError?.(iss)) ?? unwrapMessage(ctx?.error?.(iss)) ?? unwrapMessage(config.customError?.(iss)) ?? unwrapMessage(config.localeError?.(iss)) ?? "Invalid input";
  const full = {};
  for (const k of Object.keys(iss)) {
    if (k === "inst" || k === "schema" || k === "continue" || k === "input" || k === "__proto__")
      continue;
    full[k] = iss[k];
  }
  full.path ?? (full.path = []);
  full.message = message;
  if (ctx?.reportInput) {
    full.input = iss.input;
  }
  return full;
}
var highSurrogate = /[\uD800-\uDBFF]/;
function codePointLength(str) {
  const units = str.length;
  if (!highSurrogate.test(str))
    return units;
  let count = units;
  for (let i = 0;i < units - 1; i++) {
    if ((str.charCodeAt(i) & 64512) === 55296 && (str.charCodeAt(i + 1) & 64512) === 56320) {
      count--;
      i++;
    }
  }
  return count;
}
function getLengthableOrigin(input) {
  if (Array.isArray(input))
    return "array";
  if (typeof input === "string")
    return "string";
  return "unknown";
}
function issue(...args) {
  const [iss, input, inst] = args;
  if (typeof iss === "string") {
    return {
      message: iss,
      code: "custom",
      input,
      inst
    };
  }
  return { ...iss };
}
function members(proto, table) {
  for (const key in table) {
    const desc = Object.getOwnPropertyDescriptor(table, key);
    if (desc.get)
      Object.defineProperty(proto, key, { ...desc, enumerable: false });
    else
      defineBound(proto, key, desc.value);
  }
}
function own(inst, key, value, enumerable = true) {
  Object.defineProperty(inst, key, { configurable: true, writable: true, enumerable, value });
  return value;
}
function hide(inst, key, value) {
  return own(inst, key, value, false);
}
function defineBound(proto, key, fn) {
  Object.defineProperty(proto, key, {
    configurable: true,
    get() {
      return this == null ? fn : own(this, key, fn.bind(this));
    },
    set(value) {
      own(this, key, value);
    }
  });
}
function claim(inst, sentinel) {
  const proto = Object.getPrototypeOf(inst);
  return sentinel in proto ? undefined : proto;
}
var installing;
var broke = false;
var breaker = {
  configurable: true,
  get() {
    broke = true;
    return;
  }
};
function defineLazyInternal(inst, key, compute) {
  const proto = Object.getPrototypeOf(inst._zod);
  if (key in proto && installing !== inst._zod) {
    installing = undefined;
    return;
  }
  installing = inst._zod;
  Object.defineProperty(proto, key, {
    configurable: true,
    get() {
      Object.defineProperty(this, key, breaker);
      const outer = broke;
      broke = false;
      try {
        const value = compute(this);
        if (broke)
          delete this[key];
        else
          Object.defineProperty(this, key, { configurable: true, writable: true, value });
        broke = broke || outer;
        return value;
      } catch (err) {
        delete this[key];
        broke = broke || outer;
        throw err;
      }
    },
    set(value) {
      Object.defineProperty(this, key, { configurable: true, writable: true, value });
    }
  });
}
function installLazyProp(inst, key, make, enumerable) {
  const proto = claim(inst, key);
  if (!proto)
    return;
  Object.defineProperty(proto, key, {
    configurable: true,
    get() {
      const desc = { configurable: true, writable: true, enumerable, value: undefined };
      Object.defineProperty(this, key, desc);
      desc.value = make(this);
      Object.defineProperty(this, key, desc);
      return desc.value;
    },
    set(value) {
      Object.defineProperty(this, key, { configurable: true, writable: true, enumerable, value });
    }
  });
}
var CONSTANT_CATCH = "~constantCatch";
function constantCatch(value) {
  const fn = () => value;
  fn[CONSTANT_CATCH] = true;
  return fn;
}

// node_modules/zod/v4/core/core.js
var _a;
var _zodDesc = { value: undefined, enumerable: false };
var _E = "captureStackTrace" in Error ? Error : null;
function newError(Definition) {
  const E = _E;
  if (E) {
    const saved = E.stackTraceLimit;
    if (typeof saved === "number") {
      try {
        E.stackTraceLimit = 0;
      } catch {
        _E = null;
        return new Definition;
      }
      try {
        return new Definition;
      } finally {
        E.stackTraceLimit = saved;
      }
    }
  }
  return new Definition;
}
function $constructor(name, initializer, proto, params) {
  const zodProto = {};
  function Internals(def) {
    this.def = def;
    this.constr = _;
    this.traits = new Set;
  }
  Internals.prototype = zodProto;
  const protoMembers = proto;
  const initialized = protoMembers && new WeakSet;
  function init(inst, def) {
    if (!inst._zod) {
      _zodDesc.value = new Internals(def);
      try {
        Object.defineProperty(inst, "_zod", _zodDesc);
      } finally {
        _zodDesc.value = undefined;
      }
    } else if (inst._zod.traits.has(name)) {
      return;
    }
    inst._zod.traits.add(name);
    initializer(inst, def);
    if (initialized) {
      const own = Object.getPrototypeOf(inst);
      const ctorProto = inst._zod.constr.prototype;
      let up = own;
      while (up && up !== ctorProto)
        up = Object.getPrototypeOf(up);
      const target = up ?? own;
      if (!initialized.has(target)) {
        initialized.add(target);
        members(target, protoMembers);
      }
    }
    const proto = _.prototype;
    for (const k in proto) {
      if (!Object.prototype.hasOwnProperty.call(proto, k))
        continue;
      if (!(k in inst)) {
        inst[k] = proto[k].bind(inst);
      }
    }
  }
  const Parent = params?.Parent ?? Object;

  class Definition extends Parent {
  }
  Object.defineProperty(Definition, "name", { value: name });
  function _(def) {
    const inst = params?.Parent ? newError(Definition) : this;
    init(inst, def);
    const deferred = inst._zod.deferred;
    if (deferred) {
      for (const fn of deferred) {
        fn();
      }
      inst._zod.deferred = undefined;
    }
    const pp = globalThis.__zod_globalConfig?.postProcessor;
    if (pp)
      pp(inst);
    return inst;
  }
  Object.defineProperty(_, "init", { value: init });
  Object.defineProperty(_, Symbol.hasInstance, {
    value: (inst) => {
      if (params?.Parent && inst instanceof params.Parent)
        return true;
      return inst?._zod?.traits?.has(name);
    }
  });
  Object.defineProperty(_, "name", { value: name });
  return _;
}
class $ZodAsyncError extends Error {
  constructor() {
    super(`Encountered Promise during synchronous parse. Use .parseAsync() instead.`);
  }
}

class $ZodEncodeError extends Error {
  constructor(name) {
    super(`Encountered unidirectional transform during encode: ${name}`);
    this.name = "ZodEncodeError";
  }
}
(_a = globalThis).__zod_globalConfig ?? (_a.__zod_globalConfig = {});
var globalConfig = globalThis.__zod_globalConfig;
function config(newConfig) {
  if (newConfig)
    Object.assign(globalConfig, newConfig);
  return globalConfig;
}
// node_modules/zod/v4/core/errors.js
function _getMessage() {
  const internals = this._zod;
  internals.message ?? (internals.message = JSON.stringify(internals.def, jsonStringifyReplacer, 2));
  return internals.message;
}
function _setMessage(value) {
  this._zod.message = value;
}
var _messageDesc = {
  get: _getMessage,
  set: _setMessage,
  enumerable: true,
  configurable: true
};
var _issuesDesc = { value: undefined, enumerable: false };
var _installedToString = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
var initializer = (inst, def) => {
  inst.name = "$ZodError";
  _issuesDesc.value = def;
  Object.defineProperty(inst, "issues", _issuesDesc);
  _issuesDesc.value = undefined;
  Object.defineProperty(inst, "message", _messageDesc);
  const proto = Object.getPrototypeOf(inst);
  if (!_installedToString.has(proto)) {
    _installedToString.add(proto);
    Object.defineProperty(proto, "toString", {
      configurable: true,
      enumerable: false,
      get() {
        const value = () => this.message;
        Object.defineProperty(this, "toString", { value, configurable: true, writable: true });
        return value;
      },
      set(value) {
        Object.defineProperty(this, "toString", { value, configurable: true, writable: true });
      }
    });
  }
};
var $ZodError = $constructor("$ZodError", initializer);
var $ZodRealError = $constructor("$ZodError", initializer, undefined, {
  Parent: Error
});

// node_modules/zod/v4/core/parse.js
var _parse = (_Err) => {
  const fn = (schema, value, _ctx, _params) => {
    const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
    const result = schema._zod.run({ value, issues: [] }, ctx);
    if (result instanceof Promise) {
      throw new $ZodAsyncError;
    }
    if (result.issues.length) {
      const e = new (_params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
      captureStackTrace(e, _params?.callee ?? fn);
      throw e;
    }
    return result.value;
  };
  return fn;
};
var parse = /* @__PURE__ */ _parse($ZodRealError);
var _parseAsync = (_Err) => {
  const fn = async (schema, value, _ctx, params) => {
    const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
    let result = schema._zod.run({ value, issues: [] }, ctx);
    if (result instanceof Promise)
      result = await result;
    if (result.issues.length) {
      const e = new (params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
      captureStackTrace(e, params?.callee ?? fn);
      throw e;
    }
    return result.value;
  };
  return fn;
};
var parseAsync = /* @__PURE__ */ _parseAsync($ZodRealError);
var _safeParse = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
  const result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise) {
    throw new $ZodAsyncError;
  }
  return result.issues.length ? failure(_Err, result.issues, ctx) : { success: true, data: result.value };
};
var safeParse = /* @__PURE__ */ _safeParse($ZodRealError);
function failure(Err, issues, ctx) {
  let error;
  return {
    success: false,
    get error() {
      if (!error) {
        error = new Err(issues.map((iss) => finalizeIssue(iss, ctx, config())));
        issues = undefined;
        ctx = undefined;
      }
      return error;
    },
    set error(e) {
      error = e;
      issues = undefined;
      ctx = undefined;
    }
  };
}
var _safeParseAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  return result.issues.length ? failure(_Err, result.issues, ctx) : { success: true, data: result.value };
};
var safeParseAsync = /* @__PURE__ */ _safeParseAsync($ZodRealError);
// node_modules/zod/v4/core/regexes.js
var anyString = /^[\s\S]{0,}$/;
var number = /^-?\d+(?:\.\d+)?$/;
var boolean = /^(?:true|false)$/i;

// node_modules/zod/v4/core/checks.js
var $ZodCheck = /* @__PURE__ */ $constructor("$ZodCheck", (inst, def) => {
  var _a;
  inst._zod ?? (inst._zod = {});
  inst._zod.def = def;
  (_a = inst._zod).onattach ?? (_a.onattach = []);
});
var _whenHasLength = (payload) => {
  const val = payload.value;
  return !nullish(val) && val.length !== undefined;
};
var numericOriginMap = {
  number: "number",
  bigint: "bigint",
  object: "date"
};
var $ZodCheckGreaterThan = /* @__PURE__ */ $constructor("$ZodCheckGreaterThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value >= def.value : payload.value > def.value) {
      return;
    }
    payload.issues.push({
      origin: numericOriginMap[typeof payload.value] ?? origin,
      code: "too_small",
      minimum: typeof def.value === "object" ? def.value.getTime() : def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckNumberFormat = /* @__PURE__ */ $constructor("$ZodCheckNumberFormat", (inst, def) => {
  $ZodCheck.init(inst, def);
  def.format = def.format || "float64";
  const isInt = def.format?.includes("int");
  const origin = isInt ? "int" : "number";
  const [minimum, maximum] = NUMBER_FORMAT_RANGES[def.format];
  inst._zod.check = (payload) => {
    const input = payload.value;
    if (isInt) {
      if (!Number.isInteger(input)) {
        payload.issues.push({
          expected: origin,
          format: def.format,
          code: "invalid_type",
          continue: false,
          input,
          inst
        });
        return;
      }
      if (!Number.isSafeInteger(input)) {
        if (input > 0) {
          payload.issues.push({
            input,
            code: "too_big",
            maximum: Number.MAX_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        } else {
          payload.issues.push({
            input,
            code: "too_small",
            minimum: Number.MIN_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        }
        return;
      }
    }
    if (input < minimum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_small",
        minimum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
    if (input > maximum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_big",
        maximum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCheckMaxLength = /* @__PURE__ */ $constructor("$ZodCheckMaxLength", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = _whenHasLength);
  inst._zod.check = (payload) => {
    const input = payload.value;
    const units = input.length;
    const length = typeof input === "string" && units > def.maximum ? codePointLength(input) : units;
    if (length <= def.maximum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_big",
      maximum: def.maximum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStringFormat = /* @__PURE__ */ $constructor("$ZodCheckStringFormat", (inst, def) => {
  var _a, _b;
  $ZodCheck.init(inst, def);
  if (def.pattern)
    (_a = inst._zod).check ?? (_a.check = (payload) => {
      def.pattern.lastIndex = 0;
      if (def.pattern.test(payload.value))
        return;
      payload.issues.push({
        origin: "string",
        code: "invalid_format",
        format: def.format,
        input: payload.value,
        ...def.pattern ? { pattern: def.pattern.toString() } : {},
        inst,
        continue: !def.abort
      });
    });
  else
    (_b = inst._zod).check ?? (_b.check = () => {});
});
var $ZodCheckRegex = /* @__PURE__ */ $constructor("$ZodCheckRegex", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    def.pattern.lastIndex = 0;
    if (def.pattern.test(payload.value))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "regex",
      input: payload.value,
      pattern: def.pattern.toString(),
      inst,
      continue: !def.abort
    });
  };
});

// node_modules/zod/v4/core/versions.js
var version = {
  major: 4,
  minor: 6,
  patch: 7
};

// node_modules/zod/v4/core/schemas.js
var $ZodType = /* @__PURE__ */ $constructor("$ZodType", (inst, def) => {
  var _a;
  inst ?? (inst = {});
  inst._zod.def = def;
  inst._zod.bag = inst._zod.bag || {};
  inst._zod.version = version;
  const defChecks = inst._zod.def.checks;
  const checks = inst._zod.traits.has("$ZodCheck") ? [inst, ...defChecks ?? []] : defChecks?.length ? [...defChecks] : [];
  for (const ch of checks) {
    for (const fn of ch._zod.onattach) {
      fn(inst);
    }
  }
  if (checks.length === 0) {
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    inst._zod.deferred?.push(() => {
      inst._zod.run = inst._zod.parse;
    });
  } else {
    const runChecks = (payload, checks, ctx) => {
      if (payload.memo)
        return payload;
      let isAborted = aborted(payload);
      let asyncResult;
      for (const ch of checks) {
        if (ch._zod.def.when) {
          if (explicitlyAborted(payload))
            continue;
          const shouldRun = ch._zod.def.when(payload);
          if (!shouldRun)
            continue;
        } else if (isAborted) {
          continue;
        }
        const currLen = payload.issues.length;
        const _ = ch._zod.check(payload);
        if (_ instanceof Promise && ctx?.async === false) {
          throw new $ZodAsyncError;
        }
        if (asyncResult || _ instanceof Promise) {
          asyncResult = (asyncResult ?? Promise.resolve()).then(async () => {
            await _;
            const nextLen = payload.issues.length;
            if (nextLen === currLen)
              return;
            attachSchema(payload.issues, currLen, inst);
            if (!isAborted)
              isAborted = aborted(payload, currLen);
          });
        } else {
          const nextLen = payload.issues.length;
          if (nextLen === currLen)
            continue;
          attachSchema(payload.issues, currLen, inst);
          if (!isAborted)
            isAborted = aborted(payload, currLen);
        }
      }
      if (asyncResult) {
        return asyncResult.then(() => {
          return payload;
        });
      }
      return payload;
    };
    const handleCanaryResult = (canary, payload, ctx) => {
      if (aborted(canary)) {
        canary.aborted = true;
        return canary;
      }
      const checkResult = runChecks(payload, checks, ctx);
      if (checkResult instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError;
        return checkResult.then((checkResult) => inst._zod.parse(checkResult, ctx));
      }
      return inst._zod.parse(checkResult, ctx);
    };
    inst._zod.run = (payload, ctx) => {
      if (ctx.skipChecks) {
        return inst._zod.parse(payload, ctx);
      }
      if (ctx.direction === "backward") {
        const canary = inst._zod.parse({ value: payload.value, issues: [] }, { ...ctx, skipChecks: true });
        if (canary instanceof Promise) {
          return canary.then((canary) => {
            return handleCanaryResult(canary, payload, ctx);
          });
        }
        return handleCanaryResult(canary, payload, ctx);
      }
      const result = inst._zod.parse(payload, ctx);
      if (result instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError;
        return result.then((result) => runChecks(result, checks, ctx));
      }
      return runChecks(result, checks, ctx);
    };
  }
}, {
  get "~standard"() {
    return hide(this, "~standard", standardProps(this));
  },
  set "~standard"(value) {
    own(this, "~standard", value);
  }
});
var toStandardResult = (r, ctx) => r.issues.length ? { issues: r.issues.map((iss) => finalizeIssue(iss, ctx, config())) } : { value: r.value };
async function validateAsync(inst, value) {
  const ctx = { async: true };
  return toStandardResult(await inst._zod.run({ value, issues: [] }, ctx), ctx);
}
function standardProps(inst) {
  return {
    validate: (value) => {
      const ctx = { async: false };
      try {
        const r = inst._zod.run({ value, issues: [] }, ctx);
        if (!(r instanceof Promise))
          return toStandardResult(r, ctx);
      } catch (_) {}
      return validateAsync(inst, value);
    },
    vendor: "zod",
    version: 1
  };
}
var $ZodString = /* @__PURE__ */ $constructor("$ZodString", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = def.pattern ?? anyString;
  inst._zod.parse = (payload, _) => {
    if (def.coerce)
      try {
        payload.value = String(payload.value);
      } catch (_) {}
    if (typeof payload.value === "string")
      return payload;
    payload.issues.push({
      expected: "string",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
var $ZodNumber = /* @__PURE__ */ $constructor("$ZodNumber", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = number;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Number(payload.value);
      } catch (_) {}
    const input = payload.value;
    if (typeof input === "number" && !Number.isNaN(input) && Number.isFinite(input)) {
      return payload;
    }
    const received = typeof input === "number" ? Number.isNaN(input) ? "NaN" : !Number.isFinite(input) ? String(input) : undefined : undefined;
    payload.issues.push({
      expected: "number",
      code: "invalid_type",
      input,
      inst,
      ...received ? { received } : {}
    });
    return payload;
  };
});
var $ZodNumberFormat = /* @__PURE__ */ $constructor("$ZodNumberFormat", (inst, def) => {
  $ZodCheckNumberFormat.init(inst, def);
  $ZodNumber.init(inst, def);
});
var $ZodBoolean = /* @__PURE__ */ $constructor("$ZodBoolean", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = boolean;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Boolean(payload.value);
      } catch (_) {}
    const input = payload.value;
    if (typeof input === "boolean")
      return payload;
    payload.issues.push({
      expected: "boolean",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodUnknown = /* @__PURE__ */ $constructor("$ZodUnknown", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload) => payload;
});
function capSize(inst, size) {
  const caps = sizeCaps(inst._zod.def.checks);
  if (!caps.length)
    return;
  const cap = Math.min(...caps.map((c) => c[0]));
  const parse = inst._zod.parse;
  inst._zod.parse = (payload, ctx) => {
    const n = size(payload.value);
    if (n > cap && !ctx?.skipChecks && ctx?.direction !== "backward") {
      for (const [max, ch] of sizeCaps(inst._zod.def.checks)) {
        if (n > max && ch._zod.def.when(payload)) {
          const start = payload.issues.length;
          ch._zod.check(payload);
          payload.issues[start].continue = false;
          attachSchema(payload.issues, start, inst);
          return payload;
        }
      }
    }
    return parse(payload, ctx);
  };
}
var arraySize = (input) => Array.isArray(input) ? input.length : -1;
function handleArrayResult(result, final, index) {
  if (result.issues.length) {
    final.issues.push(...prefixIssues(index, result.issues));
  }
  final.value[index] = result.value;
}
var $ZodArray = /* @__PURE__ */ $constructor("$ZodArray", (inst, def) => {
  $ZodType.init(inst, def);
  const memo = globalConfig.memoizer;
  memo?.attach(inst);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!Array.isArray(input)) {
      payload.issues.push({
        expected: "array",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = memo ? memo.alloc(inst, payload, Array(input.length), ctx) : Array(input.length);
    const proms = [];
    const abortEarly = ctx?.abortEarly;
    for (let i = 0;i < input.length; i++) {
      const item = input[i];
      const result = def.element._zod.run({
        value: item,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        proms.push(result.then((result) => handleArrayResult(result, payload, i)));
      } else {
        handleArrayResult(result, payload, i);
        if (abortEarly && result.issues.length !== 0 && aborted(result))
          break;
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
  capSize(inst, arraySize);
});
function handlePropertyResult(result, final, key, input, optin, optout) {
  const isPresent = key in input;
  const isOptionalOut = optout === "optional";
  if (!isPresent && isOptionalOut && optin === "optional") {
    return;
  }
  if (result.issues.length) {
    if (optin !== undefined && isOptionalOut && !isPresent) {
      return;
    }
    final.issues.push(...prefixIssues(key, result.issues));
  }
  if (!isPresent && optin === undefined) {
    if (!result.issues.length) {
      final.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: undefined,
        path: [key]
      });
    }
    return;
  }
  if (result.value === undefined) {
    if (isPresent || optin === "defaulted" && !isOptionalOut) {
      final.value[key] = undefined;
    }
  } else {
    final.value[key] = result.value;
  }
}
var NO_SYMBOL_KEYS = [];
function normalizeDef(def) {
  const keys = Object.keys(def.shape);
  const ownSymbols = Object.getOwnPropertySymbols(def.shape);
  const symbolKeys = ownSymbols.length ? ownSymbols : NO_SYMBOL_KEYS;
  const allKeys = symbolKeys.length ? [...keys, ...symbolKeys] : keys;
  for (const k of allKeys) {
    if (!def.shape?.[k]?._zod?.traits?.has("$ZodType")) {
      throw new Error(`Invalid element at key "${String(k)}": expected a Zod schema`);
    }
  }
  const okeys = optionalKeys(def.shape);
  return {
    ...def,
    allKeys,
    symbolKeys,
    keySet: new Set(keys),
    numKeys: keys.length,
    optionalKeys: new Set(okeys)
  };
}
function handleCatchall(proms, input, payload, ctx, def, inst, abortEarly) {
  const unrecognized = [];
  const keySet = def.keySet;
  const _catchall = def.catchall._zod;
  const t = _catchall.def.type;
  const optin = _catchall.optin;
  const optout = _catchall.optout;
  let seen = 0;
  for (const key in input) {
    if (abortEarly && payload.issues.length !== seen) {
      if (aborted(payload, seen))
        break;
      seen = payload.issues.length;
    }
    if (keySet.has(key))
      continue;
    if (key === "__proto__") {
      if (t === "never")
        unrecognized.push(key);
      continue;
    }
    if (t === "never") {
      unrecognized.push(key);
      continue;
    }
    const r = _catchall.run({ value: input[key], issues: [] }, ctx);
    if (r instanceof Promise) {
      proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, optin, optout)));
    } else {
      handlePropertyResult(r, payload, key, input, optin, optout);
    }
  }
  if (unrecognized.length) {
    payload.issues.push({
      code: "unrecognized_keys",
      keys: unrecognized,
      input,
      inst,
      continue: true
    });
  }
  if (!proms.length)
    return payload;
  return Promise.all(proms).then(() => {
    return payload;
  });
}
var $ZodObject = /* @__PURE__ */ $constructor("$ZodObject", (inst, def) => {
  $ZodType.init(inst, def);
  const desc = Object.getOwnPropertyDescriptor(def, "shape");
  const sh = desc?.get ? desc.get.raw : def.shape ?? {};
  if (sh) {
    const get = () => {
      const newSh = { ...sh };
      Object.defineProperty(def, "shape", { value: newSh });
      get.raw = newSh;
      return newSh;
    };
    get.raw = sh;
    Object.defineProperty(def, "shape", { get });
  }
  const _normalized = cached(() => normalizeDef(def));
  defineLazyInternal(inst, "propValues", (zod) => {
    const shape = zod.def.shape;
    const propValues = {};
    for (const key in shape) {
      const field = shape[key]._zod;
      if (field.values) {
        if (!Object.prototype.hasOwnProperty.call(propValues, key)) {
          assignProp(propValues, key, new Set);
        }
        for (const v of field.values)
          propValues[key].add(v);
        if (field.optin !== undefined)
          propValues[key].add(undefined);
      }
    }
    return propValues;
  });
  const isObject2 = isObject;
  const catchall = def.catchall;
  let value;
  const memo = globalConfig.memoizer;
  memo?.attach(inst);
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = memo ? memo.alloc(inst, payload, {}, ctx) : {};
    const proms = [];
    const shape = value.shape;
    const abortEarly = ctx?.abortEarly;
    let seen = payload.issues.length;
    for (const key of value.allKeys) {
      if (abortEarly && payload.issues.length !== seen) {
        if (aborted(payload, seen))
          break;
        seen = payload.issues.length;
      }
      if (key === "__proto__")
        continue;
      const el = shape[key];
      const optin = el._zod.optin;
      const optout = el._zod.optout;
      const r = el._zod.run({ value: input[key], issues: [] }, ctx);
      if (r instanceof Promise) {
        proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, optin, optout)));
      } else {
        handlePropertyResult(r, payload, key, input, optin, optout);
      }
    }
    if (!catchall) {
      return proms.length ? Promise.all(proms).then(() => payload) : payload;
    }
    return handleCatchall(proms, input, payload, ctx, _normalized.value, inst, abortEarly === true);
  };
});
function handleUnionResults(results, final, inst, ctx) {
  for (const result of results) {
    if (result.issues.length === 0) {
      final.value = result.value;
      return final;
    }
  }
  const nonaborted = results.filter((r) => !aborted(r));
  if (nonaborted.length === 1) {
    final.value = nonaborted[0].value;
    return nonaborted[0];
  }
  final.issues.push({
    code: "invalid_union",
    input: final.value,
    inst,
    errors: results.map((result) => result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  });
  return final;
}
var $ZodUnion = /* @__PURE__ */ $constructor("$ZodUnion", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazyInternal(inst, "optin", (zod) => zod.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : zod.def.options.some((o) => o._zod.optin !== undefined) ? "optional" : undefined);
  defineLazyInternal(inst, "optout", (zod) => zod.def.options.some((o) => o._zod.optout === "optional") ? "optional" : undefined);
  defineLazyInternal(inst, "values", (zod) => {
    if (zod.def.options.every((o) => o._zod.values)) {
      return new Set(zod.def.options.flatMap((option) => Array.from(option._zod.values)));
    }
    return;
  });
  defineLazyInternal(inst, "pattern", (zod) => {
    if (zod.def.options.every((o) => o._zod.pattern)) {
      const patterns = zod.def.options.map((o) => o._zod.pattern);
      return new RegExp(`^(${patterns.map((p) => cleanRegex(p.source)).join("|")})$`);
    }
    return;
  });
  const first = def.options.length === 1 ? def.options[0]._zod.run : null;
  inst._zod.parse = (payload, ctx) => {
    if (first) {
      return first(payload, ctx);
    }
    let async = false;
    const results = [];
    for (const option of def.options) {
      const result = option._zod.run({
        value: payload.value,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        results.push(result);
        async = true;
      } else {
        if (result.issues.length === 0)
          return result;
        results.push(result);
      }
    }
    if (!async)
      return handleUnionResults(results, payload, inst, ctx);
    return Promise.all(results).then((results) => {
      return handleUnionResults(results, payload, inst, ctx);
    });
  };
});
var $ZodRecord = /* @__PURE__ */ $constructor("$ZodRecord", (inst, def) => {
  $ZodType.init(inst, def);
  const memo = globalConfig.memoizer;
  memo?.attach(inst);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!isPlainObject(input)) {
      payload.issues.push({
        expected: "record",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    const proms = [];
    const values = def.keyType._zod.values;
    if (values && !def.partial) {
      payload.value = memo ? memo.alloc(inst, payload, {}, ctx) : {};
      const recordKeys = new Set;
      for (const key of values) {
        if (typeof key === "string" || typeof key === "number" || typeof key === "symbol") {
          recordKeys.add(typeof key === "number" ? key.toString() : key);
          if (key === "__proto__")
            continue;
          const keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
          if (keyResult instanceof Promise) {
            throw new Error("Async schemas not supported in object keys currently");
          }
          if (keyResult.issues.length) {
            payload.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
              input: key,
              path: [key],
              inst
            });
            continue;
          }
          const outKey = keyResult.value;
          if (outKey === "__proto__")
            continue;
          const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
          if (result instanceof Promise) {
            proms.push(result.then((result) => {
              if (result.issues.length) {
                payload.issues.push(...prefixIssues(key, result.issues));
              }
              payload.value[outKey] = result.value;
            }));
          } else {
            if (result.issues.length) {
              payload.issues.push(...prefixIssues(key, result.issues));
            }
            payload.value[outKey] = result.value;
          }
        }
      }
      let unrecognized;
      for (const key in input) {
        if (!recordKeys.has(key)) {
          if (def.mode === "loose") {
            if (key === "__proto__")
              continue;
            payload.value[key] = input[key];
          } else {
            unrecognized = unrecognized ?? [];
            unrecognized.push(key);
          }
        }
      }
      if (unrecognized && unrecognized.length > 0) {
        payload.issues.push({
          code: "unrecognized_keys",
          input,
          inst,
          keys: unrecognized,
          continue: true
        });
      }
    } else {
      payload.value = memo ? memo.alloc(inst, payload, {}, ctx) : {};
      let unrecognized;
      for (const key of Reflect.ownKeys(input)) {
        if (key === "__proto__")
          continue;
        if (!Object.prototype.propertyIsEnumerable.call(input, key))
          continue;
        let keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
        if (keyResult instanceof Promise) {
          throw new Error("Async schemas not supported in object keys currently");
        }
        const checkNumericKey = typeof key === "string" && number.test(key) && keyResult.issues.length;
        if (checkNumericKey) {
          const retryResult = def.keyType._zod.run({ value: Number(key), issues: [] }, ctx);
          if (retryResult instanceof Promise) {
            throw new Error("Async schemas not supported in object keys currently");
          }
          if (retryResult.issues.length === 0) {
            keyResult = retryResult;
          }
        }
        if (keyResult.issues.length) {
          if (def.mode === "loose") {
            payload.value[key] = input[key];
          } else if (values) {
            unrecognized = unrecognized ?? [];
            unrecognized.push(key);
          } else {
            payload.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
              input: key,
              path: [key],
              inst
            });
          }
          continue;
        }
        const outKey = keyResult.value;
        if (outKey === "__proto__")
          continue;
        const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
        if (result instanceof Promise) {
          proms.push(result.then((result) => {
            if (result.issues.length) {
              payload.issues.push(...prefixIssues(key, result.issues));
            }
            payload.value[outKey] = result.value;
          }));
        } else {
          if (result.issues.length) {
            payload.issues.push(...prefixIssues(key, result.issues));
          }
          payload.value[outKey] = result.value;
        }
      }
      if (unrecognized && unrecognized.length > 0) {
        payload.issues.push({
          code: "unrecognized_keys",
          input,
          inst,
          keys: unrecognized,
          continue: true
        });
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
});
var $ZodEnum = /* @__PURE__ */ $constructor("$ZodEnum", (inst, def) => {
  $ZodType.init(inst, def);
  const values = getEnumValues(def.entries);
  const valuesSet = new Set(values);
  inst._zod.values = valuesSet;
  defineLazyInternal(inst, "pattern", (zod) => {
    const patternValues = getEnumValues(zod.def.entries).filter((k) => propertyKeyTypes.has(typeof k));
    return new RegExp(patternValues.length ? `^(${patternValues.map((o) => escapeRegex(o.toString())).join("|")})$` : "^[^\\s\\S]$");
  });
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (valuesSet.has(input)) {
      return payload;
    }
    payload.issues.push({
      code: "invalid_value",
      values,
      input,
      inst
    });
    return payload;
  };
});
var $ZodLiteral = /* @__PURE__ */ $constructor("$ZodLiteral", (inst, def) => {
  $ZodType.init(inst, def);
  const values = new Set(def.values);
  inst._zod.values = values;
  defineLazyInternal(inst, "pattern", (zod) => {
    const vals = zod.def.values;
    return new RegExp(vals.length ? `^(${vals.map((o) => typeof o === "string" ? escapeRegex(o) : o ? escapeRegex(o.toString()) : String(o)).join("|")})$` : "^[^\\s\\S]$");
  });
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (values.has(input)) {
      return payload;
    }
    payload.issues.push({
      code: "invalid_value",
      values: def.values,
      input,
      inst
    });
    return payload;
  };
});
var $ZodTransform = /* @__PURE__ */ $constructor("$ZodTransform", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  globalConfig.memoizer?.guard(inst);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      throw new $ZodEncodeError(inst.constructor.name);
    }
    const _out = def.transform(payload.value, payload);
    if (ctx.async) {
      const output = _out instanceof Promise ? _out : Promise.resolve(_out);
      return output.then((output) => {
        payload.value = output;
        return payload;
      });
    }
    if (_out instanceof Promise) {
      throw new $ZodAsyncError;
    }
    payload.value = _out;
    return payload;
  };
});
function handleOptionalResult(payload, result) {
  payload.value = result.issues.length ? undefined : result.value;
  return payload;
}
var $ZodOptional = /* @__PURE__ */ $constructor("$ZodOptional", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional");
  inst._zod.optout = "optional";
  defineLazyInternal(inst, "values", (zod) => {
    const values = zod.def.innerType._zod.values;
    return values ? new Set([...values, undefined]) : undefined;
  });
  defineLazyInternal(inst, "pattern", (zod) => {
    const pattern = zod.def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)})?$`) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    if (payload.value === undefined) {
      if (def.innerType._zod.optin !== "defaulted")
        return payload;
      const result = def.innerType._zod.run({ value: payload.value, issues: [] }, ctx);
      if (result instanceof Promise)
        return result.then((result) => handleOptionalResult(payload, result));
      return handleOptionalResult(payload, result);
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNullable = /* @__PURE__ */ $constructor("$ZodNullable", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin);
  defineLazyInternal(inst, "optout", (zod) => zod.def.innerType._zod.optout);
  defineLazyInternal(inst, "pattern", (zod) => {
    const pattern = zod.def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)}|null)$`) : undefined;
  });
  defineLazyInternal(inst, "values", (zod) => {
    return zod.def.innerType._zod.values ? new Set([...zod.def.innerType._zod.values, null]) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    if (payload.value === null)
      return payload;
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodDefault = /* @__PURE__ */ $constructor("$ZodDefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "defaulted";
  defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === undefined) {
      payload.value = def.defaultValue;
      return payload;
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleDefaultResult(result, def));
    }
    return handleDefaultResult(result, def);
  };
});
function handleDefaultResult(payload, def) {
  if (payload.value === undefined) {
    payload.value = def.defaultValue;
  }
  return payload;
}
function handleCatchResult(payload, result, def, ctx) {
  if (!result.issues.length) {
    payload.value = result.value;
    if (result.memo)
      payload.memo = true;
    return payload;
  }
  payload.value = def.catchValue({
    ...result,
    value: payload.value,
    error: {
      issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config()))
    },
    input: payload.value
  });
  return payload;
}
var $ZodCatch = /* @__PURE__ */ $constructor("$ZodCatch", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional");
  defineLazyInternal(inst, "optout", (zod) => zod.def.innerType._zod.optout);
  defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    const result = def.innerType._zod.run({ value: payload.value, issues: [] }, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleCatchResult(payload, result, def, ctx));
    }
    return handleCatchResult(payload, result, def, ctx);
  };
});
var $ZodPipe = /* @__PURE__ */ $constructor("$ZodPipe", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazyInternal(inst, "values", (zod) => zod.def.in._zod.values);
  defineLazyInternal(inst, "optin", (zod) => zod.def.in._zod.optin);
  defineLazyInternal(inst, "optout", (zod) => zod.def.out._zod.optout);
  defineLazyInternal(inst, "propValues", (zod) => zod.def.in._zod.propValues);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      const right = def.out._zod.run(payload, ctx);
      if (right instanceof Promise) {
        return right.then((right) => handlePipeResult(right, def.in, ctx));
      }
      return handlePipeResult(right, def.in, ctx);
    }
    const left = def.in._zod.run(payload, ctx);
    if (left instanceof Promise) {
      return left.then((left) => handlePipeResult(left, def.out, ctx));
    }
    return handlePipeResult(left, def.out, ctx);
  };
});
function handlePipeResult(left, next, ctx) {
  if (left.issues.some((iss) => iss.code !== "unrecognized_keys")) {
    left.aborted = true;
    return left;
  }
  return next._zod.run({ value: left.value, issues: left.issues }, ctx);
}
var $ZodCustom = /* @__PURE__ */ $constructor("$ZodCustom", (inst, def) => {
  $ZodCheck.init(inst, def);
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _) => {
    return payload;
  };
  inst._zod.check = (payload) => {
    const input = payload.value;
    const r = def.fn(input);
    if (r instanceof Promise) {
      return r.then((r) => handleRefineResult(r, payload, input, inst));
    }
    handleRefineResult(r, payload, input, inst);
    return;
  };
});
function handleRefineResult(result, payload, input, inst) {
  if (!result) {
    const _iss = {
      code: "custom",
      input,
      inst,
      path: [...inst._zod.def.path ?? []],
      continue: !inst._zod.def.abort
    };
    if (inst._zod.def.params)
      _iss.params = inst._zod.def.params;
    payload.issues.push(issue(_iss));
  }
}
// node_modules/zod/v4/core/api.js
function snapshotChecks(def) {
  if (def.checks)
    def.checks = [...def.checks];
  return def;
}
function _string(Class, params) {
  return new Class(snapshotChecks({ type: "string", ...normalizeParams(params) }));
}
function _number(Class, params) {
  return new Class(snapshotChecks({ type: "number", checks: [], ...normalizeParams(params) }));
}
function _int(Class, params) {
  return new Class({
    type: "number",
    check: "number_format",
    abort: false,
    format: "safeint",
    ...normalizeParams(params)
  });
}
function _boolean(Class, params) {
  return new Class({
    type: "boolean",
    ...normalizeParams(params)
  });
}
function _unknown(Class) {
  return new Class({
    type: "unknown"
  });
}
function _gte(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
function _maxLength(maximum, params) {
  const ch = new $ZodCheckMaxLength({
    check: "max_length",
    ...normalizeParams(params),
    maximum
  });
  return ch;
}
function _regex(pattern, params) {
  return new $ZodCheckRegex({
    check: "string_format",
    format: "regex",
    ...normalizeParams(params),
    pattern
  });
}
function _refine(Class, fn, _params) {
  const schema = new Class({
    type: "custom",
    check: "custom",
    fn,
    ...normalizeParams(_params)
  });
  return schema;
}
// node_modules/zod/v4/mini/schemas.js
var ZodMiniType = /* @__PURE__ */ $constructor("ZodMiniType", (inst, def) => {
  if (!inst._zod)
    throw new Error("Uninitialized schema in ZodMiniType.");
  $ZodType.init(inst, def);
  inst.def = def;
  inst.type = def.type;
}, {
  get with() {
    return this.check;
  },
  set with(value) {
    own(this, "with", value);
  },
  parse(data, params) {
    return parse(this, data, params, { callee: this.parse });
  },
  parseAsync(data, params) {
    return parseAsync(this, data, params, { callee: this.parseAsync });
  },
  safeParse(data, params) {
    return safeParse(this, data, params);
  },
  safeParseAsync(data, params) {
    return safeParseAsync(this, data, params);
  },
  check(...checks) {
    const def = this.def;
    return this.clone({
      ...def,
      checks: [
        ...def.checks ?? [],
        ...checks.map((ch) => typeof ch === "function" ? { _zod: { check: ch, def: { check: "custom" }, onattach: [] } } : ch)
      ]
    }, { parent: true });
  },
  clone(_def, params) {
    return clone(this, _def, params);
  },
  brand() {
    return this;
  },
  register(reg, meta) {
    reg.add(this, meta);
    return this;
  },
  apply(fn, ...args) {
    return args.length === 0 ? fn(this) : fn(this, ...args);
  }
});
var ZodMiniString = /* @__PURE__ */ $constructor("ZodMiniString", (inst, def) => {
  $ZodString.init(inst, def);
  ZodMiniType.init(inst, def);
});
function string2(params) {
  return _string(ZodMiniString, params);
}
var ZodMiniNumber = /* @__PURE__ */ $constructor("ZodMiniNumber", (inst, def) => {
  $ZodNumber.init(inst, def);
  ZodMiniType.init(inst, def);
});
function number2(params) {
  return _number(ZodMiniNumber, params);
}
var ZodMiniNumberFormat = /* @__PURE__ */ $constructor("ZodMiniNumberFormat", (inst, def) => {
  $ZodNumberFormat.init(inst, def);
  ZodMiniNumber.init(inst, def);
});
function int(params) {
  return _int(ZodMiniNumberFormat, params);
}
var ZodMiniBoolean = /* @__PURE__ */ $constructor("ZodMiniBoolean", (inst, def) => {
  $ZodBoolean.init(inst, def);
  ZodMiniType.init(inst, def);
});
function boolean2(params) {
  return _boolean(ZodMiniBoolean, params);
}
var ZodMiniUnknown = /* @__PURE__ */ $constructor("ZodMiniUnknown", (inst, def) => {
  $ZodUnknown.init(inst, def);
  ZodMiniType.init(inst, def);
});
function unknown() {
  return _unknown(ZodMiniUnknown);
}
var ZodMiniArray = /* @__PURE__ */ $constructor("ZodMiniArray", (inst, def) => {
  $ZodArray.init(inst, def);
  ZodMiniType.init(inst, def);
});
function array(element, params) {
  return new ZodMiniArray({
    type: "array",
    element,
    ...normalizeParams(params)
  });
}
var ZodMiniObject = /* @__PURE__ */ $constructor("ZodMiniObject", (inst, def) => {
  $ZodObject.init(inst, def);
  ZodMiniType.init(inst, def);
  installLazyProp(inst, "shape", (self) => self._zod.def.shape, false);
});
function object(shape, params) {
  const def = {
    type: "object",
    shape: shape ?? {},
    ...normalizeParams(params)
  };
  return new ZodMiniObject(def);
}
function looseObject(shape, params) {
  return new ZodMiniObject({
    type: "object",
    shape,
    catchall: unknown(),
    ...normalizeParams(params)
  });
}
function catchall(inst, catchall) {
  return inst.clone(mergeDefs(inst._zod.def, { catchall }));
}
var ZodMiniUnion = /* @__PURE__ */ $constructor("ZodMiniUnion", (inst, def) => {
  $ZodUnion.init(inst, def);
  ZodMiniType.init(inst, def);
});
function union(options, params) {
  return new ZodMiniUnion({
    type: "union",
    options,
    ...normalizeParams(params)
  });
}
var ZodMiniRecord = /* @__PURE__ */ $constructor("ZodMiniRecord", (inst, def) => {
  $ZodRecord.init(inst, def);
  ZodMiniType.init(inst, def);
});
function record(keyType, valueType, params) {
  if (!valueType || !valueType._zod) {
    return new ZodMiniRecord({
      type: "record",
      keyType: string2(),
      valueType: keyType,
      ...normalizeParams(valueType)
    });
  }
  return new ZodMiniRecord({
    type: "record",
    keyType,
    valueType,
    ...normalizeParams(params)
  });
}
var ZodMiniEnum = /* @__PURE__ */ $constructor("ZodMiniEnum", (inst, def) => {
  $ZodEnum.init(inst, def);
  ZodMiniType.init(inst, def);
  inst.options = [...inst._zod.values];
});
function _enum(values, params) {
  const entries = Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values;
  return new ZodMiniEnum({
    type: "enum",
    entries,
    ...normalizeParams(params)
  });
}
var ZodMiniLiteral = /* @__PURE__ */ $constructor("ZodMiniLiteral", (inst, def) => {
  $ZodLiteral.init(inst, def);
  ZodMiniType.init(inst, def);
});
function literal(value, params) {
  return new ZodMiniLiteral({
    type: "literal",
    values: Array.isArray(value) ? value : [value],
    ...normalizeParams(params)
  });
}
var ZodMiniTransform = /* @__PURE__ */ $constructor("ZodMiniTransform", (inst, def) => {
  $ZodTransform.init(inst, def);
  ZodMiniType.init(inst, def);
});
function transform(fn) {
  return new ZodMiniTransform({
    type: "transform",
    transform: fn
  });
}
var ZodMiniOptional = /* @__PURE__ */ $constructor("ZodMiniOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  ZodMiniType.init(inst, def);
});
function optional(innerType) {
  return new ZodMiniOptional({
    type: "optional",
    innerType
  });
}
var ZodMiniNullable = /* @__PURE__ */ $constructor("ZodMiniNullable", (inst, def) => {
  $ZodNullable.init(inst, def);
  ZodMiniType.init(inst, def);
});
function nullable(innerType) {
  return new ZodMiniNullable({
    type: "nullable",
    innerType
  });
}
function nullish2(innerType) {
  return optional(nullable(innerType));
}
var ZodMiniDefault = /* @__PURE__ */ $constructor("ZodMiniDefault", (inst, def) => {
  $ZodDefault.init(inst, def);
  ZodMiniType.init(inst, def);
});
function _default(innerType, defaultValue) {
  return new ZodMiniDefault({
    type: "default",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
    }
  });
}
var ZodMiniCatch = /* @__PURE__ */ $constructor("ZodMiniCatch", (inst, def) => {
  $ZodCatch.init(inst, def);
  ZodMiniType.init(inst, def);
});
function _catch(innerType, catchValue) {
  return new ZodMiniCatch({
    type: "catch",
    innerType,
    catchValue: typeof catchValue === "function" ? catchValue : constantCatch(catchValue)
  });
}
var ZodMiniPipe = /* @__PURE__ */ $constructor("ZodMiniPipe", (inst, def) => {
  $ZodPipe.init(inst, def);
  ZodMiniType.init(inst, def);
});
function pipe(in_, out) {
  return new ZodMiniPipe({
    type: "pipe",
    in: in_,
    out
  });
}
var ZodMiniCustom = /* @__PURE__ */ $constructor("ZodMiniCustom", (inst, def) => {
  $ZodCustom.init(inst, def);
  ZodMiniType.init(inst, def);
});
function refine(fn, _params = {}) {
  return _refine(ZodMiniCustom, fn, _params);
}
// src/util/maps.ts
var put = (map, key, value) => new Map([...map, [key, value]]);
var drop = (map, key) => new Map([...map].filter(([item]) => item !== key));
var add = (set, item) => new Set([...set, item]);
var without = (set, item) => new Set([...set].filter((other) => other !== item));
var only = (map, keep) => new Map([...map].filter(([, value]) => keep(value)));
var tail = (map, size) => new Map([...map].slice(-size));

// src/util/run.ts
var pool = async (items, size, work) => {
  const queue = items.entries(), done = [];
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    for (const [i, item] of queue)
      done.push([i, await work(item)]);
  }));
  return done.sort(([a], [b]) => a - b).map(([, value]) => value);
};
var running = new Map;
var once = (key, run) => {
  const old = running.get(key);
  if (old)
    return old;
  const now = run().finally(() => {
    running = drop(running, key);
  });
  running = put(running, key, now);
  return now;
};
var pause = (ms) => new Promise((done) => {
  setTimeout(done, ms).unref();
});
var within = (run, ms, spare) => {
  run.catch(() => {});
  return Promise.race([run, pause(ms).then(() => spare)]);
};
var messageOf = (error) => error instanceof Error ? error.message : String(error);
var codeOf = (error) => typeof error === "object" && error !== null && ("code" in error) ? error.code : undefined;
var failing = (label) => (error) => {
  console.error(label, messageOf(error));
  throw new Error(label);
};

// src/orca/cli.ts
import { execFile } from "node:child_process";
import { promisify } from "node:util";

// src/orca/app.ts
import { existsSync, realpathSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
var OUT = join("app.asar.unpacked", "out");
var MARK = join(OUT, "cli", "index.js");
var COMMANDS = { win32: ["orca.exe"], linux: ["orca-ide", "orca"] };
var MAC = "/Applications/Orca.app/Contents/Resources";
var above = (path) => {
  const up = dirname(path);
  return up === path ? [path] : [path, ...above(up)];
};
var resourcesFrom = (starts, exists = existsSync, marks = [MARK]) => starts.filter((start) => start !== undefined).flatMap(above).flatMap((folder) => [folder, join(folder, "resources"), join(folder, "Resources")]).find((folder) => marks.some((mark) => exists(join(folder, mark)))) ?? null;
var commandIn = (resources, platform = process.platform, exists = existsSync) => {
  const names = COMMANDS[platform] ?? ["orca"];
  return resources && names.map((name) => join(resources, "bin", name)).find(exists) || names[0] || "orca";
};
var LINKS = { ...COMMANDS, win32: ["orca.cmd", "orca.exe"] };
var linkedIn = (paths, platform = process.platform, exists = existsSync, real = realpathSync) => paths.split(delimiter).filter(Boolean).flatMap((folder) => (LINKS[platform] ?? ["orca"]).map((name) => join(folder, name))).filter(exists).flatMap((path) => {
  try {
    return [real(path)];
  } catch {
    return [];
  }
});
var electron = process.resourcesPath;
var STARTS = [process.env.ORCA_APP_RESOURCES_PATH, electron, process.execPath, MAC, ...linkedIn(process.env.PATH ?? "")];
var RESOURCES = resourcesFrom(STARTS);
var CLI = commandIn(RESOURCES ?? resourcesFrom(STARTS, existsSync, [join("bin", COMMANDS[process.platform]?.[0] ?? "orca")]));
var bundleOf = (resources) => resources?.match(/^(.+\.app)\/Contents\/Resources$/)?.[1] ?? null;
var BUNDLE = bundleOf(RESOURCES);
var app = () => {
  if (!RESOURCES)
    throw new Error("설치된 Orca를 찾지 못했습니다");
  return join(RESOURCES, OUT);
};

// src/orca/cli.ts
var exec = promisify(execFile);
var FAILED = object({ error: object({ code: string2() }) });
var failed = (error) => {
  const { stdout, killed } = object({ stdout: _catch(string2(), ""), killed: _catch(boolean2(), false) }).parse(error);
  const code = killed ? "runtime_timeout" : FAILED.safeParse(jsonOf(stdout)).data?.error.code;
  throw Object.assign(new Error(`orca 명령이 실패했습니다(${code ?? codeOf(error) ?? "까닭 모름"})`, { cause: error }), code ? { code } : {});
};
var jsonOf = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};
var ask = async (args, shape, host = "") => {
  const { stdout } = await exec(CLI, [...args, ...host === null ? [] : ["--environment", host || "local"], "--json"], { timeout: 9000, maxBuffer: 16777216, windowsHide: true }).catch(failed);
  const { result } = object({ ok: literal(true), result: unknown() }).parse(jsonOf(stdout));
  return shape.parse(result);
};

// src/orca/clock.ts
var OFF_MS = 30000;
var AGREE_MS = 1e4;
var SAMPLES = 3;
var APART_MS = 5000;
var samples = new Map;
var offsets = new Map;
var offsetOf = (host) => offsets.get(host) ?? 0;
var learn = (host, stamp, now = Date.now()) => {
  const off = offsetOf(host), old = samples.get(host) ?? [], last = old.at(-1), ahead = stamp + off - now;
  const list = last && now - last.at < APART_MS ? [...old.slice(0, -1), { at: last.at, ahead: Math.max(last.ahead, ahead) }] : [...old, { at: now, ahead }].slice(-SAMPLES);
  samples = put(samples, host, list);
  const most = Math.max(...list.map((item) => item.ahead)), least = Math.min(...list.map((item) => item.ahead)), next = Math.abs(most) < OFF_MS ? 0 : most;
  if (list.length < SAMPLES || most - least > AGREE_MS || next === off || next && Math.abs(next - off) < AGREE_MS)
    return;
  offsets = put(offsets, host, next);
  console.error(next ? `다른 컴퓨터의 시계가 ${Math.round(next / 1000)}초 어긋나 있어 맞춰 읽습니다` : "다른 컴퓨터의 시계가 다시 맞습니다");
};
var EPOCH = Date.UTC(2020, 0);
var TIME = /(?:^at|^since|timestamp|At|_at|Until)$/;
var FIXED = /resets/i;
var timeIn = (key, value, by) => {
  if (!TIME.test(key) || FIXED.test(key))
    return value;
  if (typeof value === "number")
    return value > EPOCH ? value - by : value;
  const time = typeof value === "string" ? Date.parse(value) : Number.NaN;
  return time > EPOCH ? new Date(time - by).toISOString() : value;
};
var shifted = (value, by) => {
  if (!by || typeof value !== "object" || value === null)
    return value;
  if (Array.isArray(value))
    return value.map((item) => shifted(item, by));
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, typeof item === "object" ? shifted(item, by) : timeIn(key, item, by)]));
};

// src/orca/link.ts
import { createRequire as createRequire2 } from "node:module";
import { join as join3 } from "node:path";

// src/orca/line.ts
import { createRequire } from "node:module";
import { join as join2 } from "node:path";
var IDLE_MS = 20000;
var OPEN_MS = 1000;
var AGAIN_MS = 30000;
var GREET_MS = 8000;
var REPLY_MS = 5000;
var LONG_MS = 45000;
var partsOf = (from) => {
  const use = createRequire(join2(from, "cli", "index.js")), shared = (...path) => use(join2(from, "shared", ...path)), remote = (...path) => shared("remote-runtime", ...path);
  const surface = shared("agent-session", "capabilities", "structured-agent-session-surface-capabilities.js"), session = shared("agent-session", "capabilities", "agent-session-runtime-capabilities.js");
  const abilities = [
    ...use(join2(from, "cli", "runtime", "connection", "websocket-transport.js")).CLI_CLIENT_CAPABILITIES,
    session.STRUCTURED_AGENT_SESSION_RUNTIME_CAPABILITY,
    session.CLAUDE_STRUCTURED_AGENT_SESSION_RUNTIME_CAPABILITY,
    surface.STRUCTURED_AGENT_SESSION_REGISTERED_AGENTS_RUNTIME_CAPABILITY,
    surface.PI_STRUCTURED_DIALOGS_RUNTIME_CAPABILITY
  ];
  if (abilities.some((ability) => !ability))
    throw new Error("연결 모듈이 달라졌습니다");
  const ws = use("ws"), admission = remote("requests", "remote-runtime-prepared-request-admission.js");
  if (typeof admission.releaseRemoteRuntimePreparedRequest !== "function")
    throw new Error("연결 모듈이 달라졌습니다");
  return {
    Socket: ws.default ?? ws,
    abilities: remote("remote-runtime-client-capabilities.js").remoteRuntimeClientCapabilities(abilities),
    ...remote("control", "remote-runtime-one-link.js"),
    ...remote("remote-runtime-client-framing.js"),
    ...remote("remote-runtime-sealed-frame.js"),
    ...remote("remote-runtime-connect-bound.js"),
    ...remote("remote-runtime-memory-limits.js"),
    ...remote("requests", "remote-runtime-request-frames.js"),
    ...remote("requests", "remote-runtime-request-preparation.js"),
    ...admission,
    ...remote("requests", "remote-runtime-request-own-socket.js")
  };
};
var dial = (parts, connection, handshake, onEnd) => new Promise((ready, fail) => {
  const socket = new parts.Socket(connection.endpoint, parts.remoteRuntimeConnectOptions({ maxPayload: parts.REMOTE_RUNTIME_MAX_WEBSOCKET_FRAME_BYTES }));
  let stage = "hello", waiting = new Map, listeners = new Map, idle, silence;
  let last = 0, working = 0;
  const end = (error) => {
    if (stage === "ended")
      return;
    stage = "ended";
    clearTimeout(idle);
    clearTimeout(silence);
    clearTimeout(greeting);
    for (const { reject, free, timer } of waiting.values()) {
      clearTimeout(timer);
      free();
      reject(error);
    }
    waiting = new Map;
    for (const { off } of listeners.values())
      off();
    listeners = new Map;
    socket.terminate();
    onEnd();
    fail(error);
  };
  const greeting = setTimeout(() => end(parts.remoteRuntimeUnavailableError("인사에 답이 없습니다")), GREET_MS);
  const rest = () => {
    clearTimeout(idle);
    idle = setTimeout(() => end(parts.remoteRuntimeUnavailableError()), IDLE_MS);
    idle.unref();
  };
  const alive = () => {
    last = Date.now();
  };
  const watch = () => {
    clearTimeout(silence);
    const left = last + REPLY_MS - Date.now();
    if (!waiting.size || stage === "ended")
      return;
    if (left <= 0)
      return end(parts.remoteRuntimeUnavailableError());
    silence = setTimeout(watch, left);
  };
  const settle = (id) => {
    const item = waiting.get(id);
    clearTimeout(item?.timer);
    item?.free();
    waiting = drop(waiting, id);
    return item;
  };
  const late = (id, timeoutMs) => {
    const item = waiting.get(id), left = item ? Math.min(working, item.at + LONG_MS) + timeoutMs - Date.now() : 0;
    if (item && left > 0)
      waiting = put(waiting, id, { ...item, timer: setTimeout(late, left, id, timeoutMs) });
    else
      settle(id)?.reject(parts.remoteRuntimeTimeoutError?.() ?? parts.remoteRuntimeUnavailableError());
  };
  const request = (method, params, timeoutMs, envelope, signal, options = {}) => new Promise((resolve, reject) => {
    if (stage !== "open")
      throw parts.remoteRuntimeUnavailableError();
    signal?.throwIfAborted();
    const { requestId, pendingRequest } = parts.prepareRuntimeSocketRequest(connection, method, params, envelope, options.prepareRequest);
    const first = !waiting.size;
    waiting = put(waiting, requestId, { at: Date.now(), resolve, reject, free: () => parts.releaseRemoteRuntimePreparedRequest(pendingRequest), timer: setTimeout(late, timeoutMs, requestId, timeoutMs) });
    if (first) {
      alive();
      watch();
    }
    try {
      options.beforeSend?.();
      socket.send(handshake.channel.sealText(parts.takeRemoteRuntimePreparedRequest(pendingRequest)));
    } catch (error) {
      settle(requestId);
      throw error;
    }
    rest();
  });
  const listen = (method, listener) => {
    if (stage !== "open")
      return listener.off();
    const { requestId, pendingRequest } = parts.prepareRuntimeSocketRequest(connection, method, undefined, undefined, undefined);
    listeners = put(listeners, requestId, listener);
    try {
      socket.send(handshake.channel.sealText(parts.takeRemoteRuntimePreparedRequest(pendingRequest)));
    } catch (error) {
      listeners = drop(listeners, requestId);
      throw error;
    } finally {
      parts.releaseRemoteRuntimePreparedRequest(pendingRequest);
    }
  };
  const hear = (listener, { id = "", ok, result }) => {
    if (ok !== false)
      return listener.on(result);
    listeners = drop(listeners, id);
    listener.off();
  };
  const receive = (frame) => {
    if (stage === "hello") {
      const refused = parts.remoteRuntimeReadyError(parts.acceptSealedReady(handshake, frame), { pairingStage: "host-identity" });
      if (refused)
        return end(refused);
      stage = "auth";
      return void Promise.resolve(handshake.sealAuth(connection.credential, { clientCapabilities: parts.abilities })).then((sealed) => socket.send(sealed)).catch(end);
    }
    const opened = parts.openSealedText(handshake, frame);
    if (opened.kind === "failed")
      return end(parts.invalidRemoteRuntimeResponseError(opened.message));
    if (stage === "auth") {
      if (handshake.classifyAuthReply(opened.text).kind !== "authenticated")
        return end(parts.invalidRemoteRuntimeResponseError("인증되지 않았습니다"));
      stage = "open";
      clearTimeout(greeting);
      rest();
      return ready({ request, listen, rest });
    }
    const reply = parts.parseRemoteRuntimeReplyText(opened.text);
    if (reply?._keepalive === true)
      return void (working = Date.now());
    const listener = reply?.id ? listeners.get(reply.id) : undefined;
    if (reply && listener)
      hear(listener, reply);
    else if (reply?.id)
      settle(reply.id)?.resolve(reply);
  };
  socket.on("open", () => socket.send(handshake.helloText()));
  socket.on("upgrade", ({ socket: wire }) => wire?.on("data", alive));
  socket.on("message", (data, binary) => {
    alive();
    try {
      receive(parts.readSealedFrame(data, binary));
    } catch (error) {
      end(error instanceof Error ? error : new Error(messageOf(error)));
    }
  });
  socket.on("error", (error) => end(parts.remoteRuntimeUnavailableError(error.message)));
  socket.on("close", () => end(parts.remoteRuntimeUnavailableError()));
});
var parts = null;
var lines = new Map;
var failed2 = new Map;
var made = 0;
var held = (host) => !!lines.get(host)?.request;
var subscribe = (host, method, listener) => {
  const line = lines.get(host);
  if (!line?.request)
    return false;
  line.listen(method, listener);
  return true;
};
var stay = (host) => {
  const line = lines.get(host);
  if (line?.request)
    line.rest();
};
var settled = (host) => Promise.race([lines.get(host)?.opening, new Promise((done) => {
  setTimeout(done, OPEN_MS).unref();
})]);
var hold = (from, host, connection) => {
  if (lines.has(host) || Date.now() - (failed2.get(host) ?? 0) < AGAIN_MS)
    return;
  const drop2 = () => {
    lines = drop(lines, host);
    parts?.clearRemoteRuntimeOneLink?.(host);
  };
  const open = async () => {
    const kit = parts ??= partsOf(from);
    const number = made += 1;
    const { request, listen, rest } = await kit.withRemoteRuntimeFramingFallback(connection.hostPublicKeyB64, {
      attempt: (handshake) => dial(kit, connection, handshake, drop2),
      readStatus: (handshake) => kit.sendRemoteRuntimeRequestOnOwnSocket(connection, "status.get", undefined, 9000, undefined, undefined, undefined, kit.abilities, undefined, undefined, handshake)
    });
    const line = { request, listen, rest, socketGeneration: { peek: () => number } };
    lines = put(lines, host, line);
    kit.setRemoteRuntimeOneLink(host, connection, () => lines.get(host) === line ? line : null);
  };
  const opening = Promise.resolve().then(open).catch((error) => {
    drop2();
    failed2 = put(failed2, host, Date.now());
    console.error("연결을 열어 두지 못해 요청마다 새로 연결합니다:", messageOf(error));
  });
  lines = put(lines, host, { opening });
};

// src/orca/link.ts
var TIMEOUT_MS = 9000;
var load = async () => {
  const from = app(), use = createRequire2(import.meta.url);
  use(join3(from, "shared", "remote-runtime", "host-store", "runtime-environment-store-execution.js")).useInlineEnvironmentStoreForCli();
  return use(join3(from, "cli", "runtime", "client.js")).RuntimeClient;
};
var module = null;
var clients = new Map;
var connect = async (host) => {
  module ??= load();
  const RuntimeClient = await module, old = clients.get(host);
  if (old)
    return old;
  const client = new RuntimeClient(undefined, TIMEOUT_MS, null, host || null);
  clients = put(clients, host, client);
  return client;
};
var ready = async (host) => {
  if (held(host))
    return;
  const client = await connect(host).catch(() => null), connection = await Promise.resolve(client?.remote ?? client?.resolveRemote?.()).catch(() => null);
  if (connection?.endpoint)
    hold(app(), host, connection);
  await settled(host);
};
var send = async (method, params, host) => {
  try {
    return (await (await connect(host)).call(method, params)).result;
  } catch (error) {
    clients = drop(clients, host);
    throw error;
  }
};
var call = async (method, params, host = "") => {
  if (host)
    await ready(host);
  const kept = held(host);
  return send(method, params, host).catch((error) => {
    if (kept && codeOf(error) === "remote_runtime_unavailable")
      return send(method, params, host);
    throw error;
  });
};

// src/orca/reach.ts
var AWAY = new Set(["remote_runtime_unavailable", "remote_runtime_busy", "runtime_unavailable", "runtime_timeout"]);
var isAway = (error) => AWAY.has(codeOf(error));
var HOLD_MS = 60000;
var down = new Map;
var trying = new Set;
var mark = (host) => {
  down = put(down, host, Date.now());
};
var isDown = (host, now = Date.now()) => now - (down.get(host) ?? -Infinity) < HOLD_MS;
var downError = () => Object.assign(new Error("연결되지 않은 컴퓨터입니다"), { code: "remote_runtime_unavailable" });
var reach = async (host, run, knock) => {
  if (host && down.has(host)) {
    if (!trying.has(host)) {
      trying = add(trying, host);
      knock().then(() => {
        down = drop(down, host);
      }, () => mark(host)).finally(() => {
        trying = without(trying, host);
      });
    }
    throw downError();
  }
  try {
    return await run();
  } catch (error) {
    if (host && isAway(error))
      mark(host);
    throw error;
  }
};

// src/orca/shapes.ts
var s = string2();
var n = nullish2(number2());
var text = nullish2(s);
var list = (shape) => pipe(array(_catch(nullable(object(shape)), null)).check(refine((items) => !items.length || items.some((item) => item !== null), "목록의 모양이 달라졌습니다")), transform((items) => items.filter((item) => item !== null)));
var maybe = (shape) => nullish2(object(shape));
var items = object({
  items: list({
    uid: s,
    number: n,
    title: text,
    status: s,
    description: _catch(text, null),
    doneMeans: _catch(text, null),
    closeNote: _catch(text, null),
    snoozedUntil: n,
    createdAt: n,
    updatedAt: n,
    closedAt: n,
    chat: maybe({ id: text }),
    wait: maybe({ text, at: n }),
    question: maybe({ gist: text, text, decisions: _catch(nullish2(list({ question: text })), null) }),
    links: _catch(nullish2(list({ kind: text, ref: text, latest: _catch(text, null), startedAt: _catch(n, null), active: nullish2(boolean2()), wakesAt: n })), null)
  }),
  counts: _catch(nullish2(record(s, number2())), null),
  nextCursor: _catch(text, null)
});
var SHAPES = {
  bots: object({
    bots: list({ id: s, name: s, agent: text, specialty: text, paused: _catch(nullish2(boolean2()), null), server: maybe({ name: s, on: s }) }),
    unreachable: nullish2(list({ name: s }))
  }),
  chats: object({ chats: list({ id: s, title: text, home: optional(boolean2()), homeOf: _catch(text, null), closed: optional(boolean2()), lastActivityAt: nullish2(union([s, number2()])), lastAsked: text }) }),
  jobs: object({ items: list({ id: s, title: text, agent: text, workspace: text, state: text, startedAt: n, dispatchId: text, progressNote: text, progressUpdatedAt: n, source: _catch(maybe({ title: text }), null) }) }),
  items,
  spaces: object({ worktrees: list({ worktreeId: s, bot: text, botHome: nullish2(boolean2()) }) }),
  sessions: object({ agents: list({ orcaSessionId: text, paneKey: text, title: text, worktreeId: text, hostId: text, agent: text, state: s, updatedAt: n }), truncated: optional(boolean2()) }),
  hosts: object({ hosts: list({ id: s, name: s, kind: s }) }),
  states: object({ worktrees: array(object({ agents: _catch(array(looseObject({ paneKey: text, orcaSessionId: text })), []) })) }),
  worker: object({ dispatch: object({ assigneePaneKey: text }) }),
  plans: object({ automations: list({ id: s, name: text, prompt: text, bot: maybe({ botId: text }), enabled: nullish2(boolean2()), nextRunAt: n, precheck: optional(unknown()) }) }),
  runs: object({ runs: list({ automationId: s, chatSessionId: text, startedAt: n }) }),
  inbox: object({ messages: array(_catch(nullable(object({ id: s, type: s, from_handle: s, to_handle: s, run_id: text, thread_id: _catch(text, null), subject: text, body: text, created_at: s })), null)) }),
  output: object({
    projection: object({
      runId: text,
      liveness: _catch(maybe({ verdict: text }), null),
      attention: _catch(maybe({ categories: nullish2(array(s)) }), null),
      stage: object({ activity: text, backgroundWait: _catch(maybe({ since: n, commands: nullish2(array(s)) }), null) })
    }),
    transcript: maybe({ messages: list({
      role: s,
      timestamp: n,
      completedAt: n,
      blocks: list({ type: s, text, name: text, state: text, callId: _catch(text, null), input: _catch(maybe({ description: text }), null), failure: _catch(maybe({ kind: text, usageLimit: _catch(maybe({ resetsAt: n }), null) }), null) })
    }) })
  }),
  chat: object({ entries: list({ kind: s, role: text, text, name: text, state: text, tools: _catch(nullish2(list({ name: text, state: text })), null) }) })
};

// src/orca/reads.ts
var botArg = (name) => `--bot=${name}`;
var read = (shape, method, params, ...args) => ({ method, params, args, shape });
var MOST = 100;
var items2 = ({ id, name }, statuses, limit, cursor) => read(SHAPES.items, "bots.items.list", { botId: id, statuses, limit, ...cursor ? { cursor } : {} }, "bot", "item", "list", botArg(name), "--status", statuses.join().replace("working", "in_progress"), "--limit", String(limit), ...cursor ? ["--cursor", cursor] : []);
var READS = {
  bots: () => read(SHAPES.bots, "bots.roster", { allComputers: true }, "bot", "list"),
  chats: ({ id, name }) => read(SHAPES.chats, "bots.chats", { excludeWorkers: true, botId: id }, "bot", "chats", botArg(name)),
  jobs: ({ id, name }) => read(SHAPES.jobs, "bots.work.list", { botId: id }, "bot", "work", "list", botArg(name)),
  asks: (who) => items2(who, ["needs_you"], MOST),
  doing: (who) => items2(who, ["needs_you", "working"], MOST),
  waits: (who) => items2(who, ["waiting"], MOST),
  planned: (who) => items2(who, ["planned"], MOST),
  closed: (who, cursor) => items2(who, ["done"], MOST, cursor),
  sessions: () => read(SHAPES.sessions, "agent.list", {}, "agent", "list"),
  working: () => read(SHAPES.sessions, "agent.list", { state: "working" }, "agent", "list", "--state", "working"),
  asking: (state) => read(SHAPES.sessions, "agent.list", { state }, "agent", "list", "--state", state),
  states: () => read(SHAPES.states, "worktree.ps", { limit: 1e4 }, "worktree", "ps", "--limit", "10000"),
  spaces: () => read(SHAPES.spaces, "worktree.ps", { limit: 1e4 }, "worktree", "ps", "--limit", "10000"),
  worker: (dispatch) => read(SHAPES.worker, "orchestration.workerShow", { dispatch }, "orchestration", "worker-show", "--dispatch", dispatch, "--full"),
  inbox: (limit) => read(SHAPES.inbox, "orchestration.inbox", { limit }, "orchestration", "inbox", "--full", "--limit", String(limit)),
  output: (dispatch, limit) => read(SHAPES.output, "orchestration.workerRead", { dispatch, limit }, "orchestration", "worker-read", "--dispatch", dispatch, "--limit", String(limit)),
  chat: (id, limit = 12) => read(SHAPES.chat, "agent.read", { id: `orca_session_id:${id}`, limit }, "agent", "read", `orca_session_id:${id}`, "--limit", String(limit)),
  plans: () => read(SHAPES.plans, "automation.list", undefined, "automations", "list"),
  runs: () => read(SHAPES.runs, "automation.runs", { limit: 100 }, "automations", "runs", "--limit", "100")
};
var RETRY_MS = 300000;
var AGAIN_MS2 = 60000;
var MISSING = "method_not_found";
var blocked = new Map;
var isClosed = (error) => codeOf(error) === "bots_disabled";
var isMissing = (error) => codeOf(error) === MISSING;
var get = async ({ method, params, args, shape }, host = "", { direct = call, command = ask, now = Date.now(), knock = false } = {}) => {
  if (host && !knock && isDown(host, now))
    throw downError();
  const key = `${host} ${method}`, old = blocked.get(key), way = old && old.until > now ? old.way : null, missing = (cause) => Object.assign(new Error(`이 Orca에는 ${method}가 없습니다`, { cause }), { code: MISSING });
  if (way === "missing")
    throw missing();
  if (way === "command")
    return shifted(await command(args, shape, host), offsetOf(host));
  try {
    return shifted(shape.parse(await direct(method, params, host)), offsetOf(host));
  } catch (error) {
    if (isAway(error) || isClosed(error) || way === "direct")
      throw error;
    const found = await command(args, shape, host).catch((other) => {
      const gone = isMissing(error);
      blocked = put(blocked, key, gone ? { until: now + RETRY_MS, way: "missing" } : { until: now + AGAIN_MS2, way: "direct" });
      if (!gone)
        console.error(`${method}를 읽지 못했습니다. 바로 물은 결과:`, messageOf(error), "/ 명령으로 물은 결과:", messageOf(other));
      throw gone ? missing(other) : isAway(other) ? error : other;
    });
    console.error(`${method}를 바로 읽지 못해 orca 명령으로 읽습니다:`, messageOf(error));
    blocked = put(blocked, key, { until: now + RETRY_MS, way: "command" });
    return shifted(found, offsetOf(host));
  }
};
var knock = (host) => get(READS.working(), host, { knock: true });

// src/util/secrets.ts
var LINK = "";
var PASS = "비밀번호|비번|암호|패스워드|password|passwd|passphrase|passcode|pwd|pw|パスワード|密码|密碼|contraseña|senha|passwort|kennwort|mot de passe|пароль";
var CODE = "인증 ?번호|인증 ?코드|복구 ?코드|2fa(?: ?(?:code|코드))?|otp|(?:verification|security|login|recovery|backup) code|認証コード|验证码|驗證碼";
var KEY = "(?:access|auth|refresh|api|bot)?[ _-]?token|토큰|(?:client[ _-]?)?secret|credentials?|(?:api|access|account|private|secret|encryption)[ _-]?key";
var TAIL = "(?:s|[_-]?\\d{1,3}|[_-]\\w{1,20})?";
var EAST = "가-힣ぁ-ヶ一-龥";
var STOP = "(?=[\\s,;:)}|\\]]|\\.(?:\\s|$)|$)";
var WORDS = "stored|set|missing|required|optional|hidden|none|null|undefined|true|false|invalid|expired|expires|string|text|varchar|number|integer|boolean|bytes|uuid|unknown|any|(?:aes|rsa|sha|ed)-?\\d{1,5}(?:-\\w{2,8})?";
var FOLDER = "~?(?:/[a-z._-]{1,60}){2,12}/?(?=[\\s,;)]|$)|(?<=\\bpwd[\"'`*\\s:=：]{1,8})~?/[\\w.-]+(?:/|\\s|$)";
var QUOTED = "\"[^\"\\n]*\"|'[^'\\n]*'|`[^`\\n]*`";
var BARE = `(?![^\\s\\d]{0,60}[${EAST}]|[!-~]{0,3}[${EAST}]|${FOLDER}|(?:${WORDS})${STOP}|(?<=tokens["'\`*\\s:=：]{1,8})[\\d,.]+[km]?${STOP})[^\\s}]+`;
var FILE = "(?:[\\w.-]{1,60}/){0,8}[\\w-]{1,60}\\.(?:md|txt|json|ya?ml|toml|env|[cm]?[jt]sx?|py|go|rs|rb|java|kt|swift|sh|sql|html|css|csv|pdf|docx?|xlsx?|png)(?=[\\s,)]|$)";
var IS = "[\"'`*]{0,3}\\s{0,3}[:=：]\\*{0,2}\\s{0,3}";
var BE = "(?:(?:は|が|是|为|為)\\s{0,3}|(?: ?값)?(?:는|은|가|이|를)?(?: (?:is|es|ist|est))?\\s{1,3})";
var flag = (source, flags = "gi") => new RegExp(source, flags);
var named = (text) => {
  const words = text.split(/(?=[A-Z])/);
  return !/\d/.test(text) && words.length > 2 && text.length / words.length >= 4;
};
var long = (text) => named(text) ? text : /[A-Za-z0-9]{30,}/.test(text) || /\d/.test(text) && /[A-Za-z0-9]{16,}/.test(text) ? "…" : text;
var RULES = [
  [/-----BEGIN [A-Z ]{0,30}PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]{0,30}-----|$)/g, "…"],
  [flag(`((?:authorization|x-api-key)["']?\\s{0,3}[:=：]\\s{0,3}["']?(?:(?:basic|bearer|token)\\s+)?)[!-~]+`), "$1…"],
  [flag(`((?:${PASS}|${CODE}|${KEY})${TAIL}${IS})(?:${QUOTED}|${BARE})`), "$1…"],
  [flag(`((?:${PASS}|${CODE}|${KEY})\\s{0,3}\\|\\s{0,3})${BARE}`), "$1…"],
  [flag(`((?:seed|recovery|mnemonic|secret) phrase${IS})[^\\n]+`), "$1…"],
  [flag(`((?:set-)?cookie["']?\\s{0,3}[:=]\\s{0,3})(?=[^\\n]{0,80}=)[^\\n"']+`), "$1…"],
  [flag(`((?:\\w{1,20}[_-]pass|패스)${IS})(?:${QUOTED}|(?!\\d{1,4}(?:\\D|$))${BARE})`), "$1…"],
  [flag(`(--?(?:${PASS}|${KEY})[ =])(?:${QUOTED}|[^\\s]+)`), "$1…"],
  [flag(`((?:${PASS}|${CODE})${BE})(?=[!-~]{0,60}\\d)[!-~]{4,}`), "$1…"],
  [flag(`((?:${PASS})(?:는|은|이)?\\s{1,3})(?!${FILE})[!-~]{10,}(?=\\s{0,2}(?:입니다|이에요|예요|이야|야|이고|으로|로)(?:[\\s.,]|$))`), "$1…"],
  [flag(`((?:${CODE})(?:는|은|이)?)\\d{4,}`), "$1…"],
  [/(\bPIN(?: ?번호)?(?:는|은|이)?(?: is)?[ :=]{1,4})\d{4,8}\b(?![.\-년월일자건개명회원%])/gi, "$1…"],
  [flag(`((?:${KEY}|bearer)${BE})(?=[!-~]{0,200}\\d)(?=[!-~]{0,200}[a-z])[!-~]{6,}`), "$1…"],
  [/((?:^|\s)(?:-u|--user)\s+[^\s:]{1,80}:)\S+/g, "$1…"],
  [/(\bmysql\w{0,10}\b[^\n]{0,200}?\s-p)\S+/g, "$1…"],
  [/(\b(?:docker|podman|nerdctl|buildah|skopeo|oras|registry|az|cf|oc)\s{1,3}login\b[^\n]{0,200}?\s-p[ =]?)\S+/g, "$1…"],
  [/(?<![\w-])[\w-]{23,28}\.[\w-]{6,7}\.[\w-]{27,}/g, "…"],
  [/(?<![\w/+.-])(?=[A-Za-z/+]{0,39}\d)(?=[a-z\d/+]{0,39}[A-Z])(?=[A-Z\d/+]{0,39}[a-z])[\w/+]{40}(?![\w/+=.-])/g, "…"],
  [/\b(?:sk|rk|pk|xox[abeprs]|glpat|shp[a-z]{2})[-_](?=[\w-]{0,200}\d)[\w-]{8,}|\b(?:gh[oprsu]|github_pat|npm|hf)_(?=\w{0,200}\d)\w{8,}|\b(?:AKIA|ASIA)[A-Z0-9]{12,}|\bAIza[\w-]{20,}|\bGOCSPX-[\w-]{10,}|\bSG\.[\w-]{10,}\.[\w-]{10,}|\bxapp-[\w-]{8,}|\beyJ[\w-]{5,600}\.[\w-]+(?:\.[\w-]*)?/g, "…"],
  [/\b[a-z][a-z0-9+.-]{0,20}:\/\/[^\s)\]>"'`]+|\bwww\.[^\s)\]>"'`]+/gi, LINK],
  [/[\w.+-]{1,64}@[\w-]+\.[\w.-]+/g, "…"],
  [/[A-Za-z0-9_-]{30,}/g, long],
  [/\b\d{6}-[1-4]\d{6}\b/g, "…"],
  [/\b\d{3}-\d{2}-\d{4}\b|\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g, "…"],
  [/\+\d(?:[- .()]{0,2}\d){8,14}\b/g, "…"],
  [/\b[3-6]\d{3}([- ]?)\d{4}\1\d{4}\1\d{4}\b|\b3[47]\d{2}[- ]\d{6}[- ]\d{5}\b/g, "…"],
  [/(?<![\d.])(?:\+\d{1,3}[- .]?\(?\d{1,4}\)?|\(?0\d{1,2}\)?|\(\d{3}\))[- .]?\d{3,4}[- .]?\d{4}\b|\b\d{3}-\d{3,4}-\d{4}\b/g, "…"]
];
var clean = (text) => RULES.reduce((out, [find, put]) => typeof put === "string" ? out.replace(find, put) : out.replace(find, put), text);
var SHORT = 2000;
var KEEP = 3000;
var plain = new Set;
var hide2 = (text) => {
  if (plain.has(text))
    return text;
  const out = clean(text);
  if (out !== text || text.length > SHORT)
    return out;
  if (plain.size >= KEEP)
    for (const old of [...plain].slice(0, KEEP / 2))
      plain.delete(old);
  plain.add(text);
  return out;
};

// src/util/text.ts
var MOST2 = 20000;
var cut = (text, max) => text.length > max ? `${text.slice(0, max - 1).replace(/[\uD800-\uDBFF]$/, "").trimEnd()}…` : text;
var mask = (text, max = 90) => cut(hide2((text ?? "").slice(0, MOST2)).trim(), max);
var unmark = (text) => hide2(text.slice(0, MOST2)).replace(/```[\s\S]*?(```|$)/g, " ").replace(/\[([^\]\n]+)\]\([^)\s]*\)?/g, "$1").replace(/^[ \t]*(#+|[-*])[ \t]+/gm, "").replace(/\*\*|`/g, "");
var spoken = (text, max = 170) => mask((unmark(text ?? "").trim().split(/\n\s*\n/)[0] ?? "").replace(/\s+/g, " "), max);
var bodyOf = (text) => mask(unmark(text ?? "").replace(/\n{3,}/g, `

`), 1500);
var CODE2 = /`[^`]*`|[\w$@./-]*[\w$][._/$-][\w$][\w$@./-]*|\b[a-z]+[A-Z]\w*/g;
var korean = (text) => {
  const words = (text ?? "").replace(CODE2, " "), hangul = (words.match(/[가-힣]/g) ?? []).length, latin = (words.match(/[A-Za-z]/g) ?? []).length;
  return hangul > 1 && hangul / (hangul + latin) > 0.33;
};
var subject = (text) => mask((text ?? "").replace(/^(\s*Re:\s*)+/i, ""));

// src/bots/faces.ts
import { readFile, readdir } from "node:fs/promises";
import { join as join4 } from "node:path";
var KEEP_MS = 60000;
var SOON_MS = 5000;
var LOOKS = object({ botsEnabled: _catch(optional(boolean2()), undefined), bots: array(object({ id: string2(), avatar: nullish2(string2()), avatarColor: _catch(nullish2(string2().check(_regex(/^#[0-9a-f]{6}$/))), null) })) });
var PICTURE = object({ png: nullish2(string2()) });
var BASE_COLOR = "#b3dbf4";
var kept = new Map;
var looksNow = (host) => kept.get(host)?.looks ?? new Map;
var isOff = (host) => !!kept.get(host)?.off;
var looksOf = async (host) => {
  const old = kept.get(host);
  return old && Date.now() < old.until ? old.looks : once(`looks ${host}`, () => readLooks(host));
};
var readLooks = async (host) => {
  const old = kept.get(host);
  const seen = await call("bots.list", undefined, host).then((result) => {
    const { bots, botsEnabled } = LOOKS.parse(result);
    return { off: botsEnabled === false, looks: new Map(bots.map(({ id, avatar, avatarColor }) => [id, { avatar: avatar ?? "", color: avatarColor ?? "" }])) };
  }).catch((error) => {
    console.error("봇 얼굴을 읽지 못했습니다:", messageOf(error));
    return { looks: old?.looks ?? new Map, off: !!old?.off };
  });
  kept = put(kept, host, { until: Date.now() + (seen.off ? SOON_MS : KEEP_MS), ...seen });
  return seen.looks;
};
var mascot = async (name, color) => {
  const folder = join4(app(), "renderer", "assets"), file = (await readdir(folder)).find((item) => item.startsWith(`${name}-`) && item.endsWith(".svg"));
  if (!file)
    return null;
  const svg = await readFile(join4(folder, file), "utf8");
  return `data:image/svg+xml;base64,${Buffer.from(color ? svg.replaceAll(BASE_COLOR, color) : svg).toString("base64")}`;
};
var faceOf = async (id, host) => {
  const { avatar = "", color = "" } = (await looksOf(host)).get(id) ?? {};
  if (!avatar)
    return { image: null, emoji: null };
  const [kind, value = ""] = avatar.split(":");
  if (kind === "mascot")
    return { image: /^[A-Z]\d$/.test(value) ? await mascot(value, color) : null, emoji: null };
  if (kind !== "upload")
    return { image: null, emoji: avatar };
  const { png } = PICTURE.parse(await call("bots.avatar.read", { botId: id }, host));
  return { image: png ? `data:image/png;base64,${png}` : null, emoji: null };
};
var PART = 700000;
var LARGE = 8;
var PART_MS = 60000;
var large = new Map;
var facePart = async (id, from, read) => {
  const old = from ? large.get(id) : undefined, face = old ? { image: old.image, emoji: null } : await read(), { image } = face, end = from + PART, now = Date.now();
  if (!image || image.length <= PART)
    return face;
  const more = end < image.length, rest = [...large].filter(([other, { at }]) => other !== id && now - at < PART_MS);
  large = new Map(more ? [...rest.slice(1 - LARGE), [id, { image, at: now }]] : rest);
  return { emoji: null, image: image.slice(from, end), ...more ? { next: end } : {} };
};

// src/bots/roster.ts
var KEEP_MS2 = 30000;
var LATE_MS = 1000;
var FACES_MS = 1500;
var kept2 = null;
var waited = new Set;
var botOf = ({ id, name, specialty, server, paused }, look) => ({ id, name, about: mask((specialty ?? "").split(`
`)[0], 80), host: server?.on ?? "", look, ...paused ? { paused } : {} });
var refresh = () => once("roster", async () => {
  const raw = await get(READS.bots()), now = { at: Date.now(), raw };
  kept2 = now;
  return now;
});
var readRoster = async (maxAge = KEEP_MS2) => {
  const old = kept2, now = old && Date.now() - old.at < maxAge ? old : await (old && maxAge >= KEEP_MS2 ? within(refresh(), LATE_MS, old) : refresh()), { bots, unreachable } = now.raw;
  const servers = new Map(bots.flatMap(({ server }) => server ? [[server.on, server.name]] : [])), hosts = [...new Set(bots.map((bot) => bot.server?.on ?? ""))];
  const faces = Promise.all(hosts.map(looksOf)), fresh = hosts.some((host) => !waited.has(host));
  if (fresh)
    await Promise.race([faces, new Promise((done) => {
      setTimeout(done, FACES_MS).unref();
    })]);
  waited = new Set(hosts);
  const looks = new Map(hosts.flatMap((host) => [...looksNow(host)]));
  return {
    offline: (unreachable ?? []).map((server) => server.name),
    off: hosts.filter(isOff),
    hosts: hosts.map((id) => id ? { id, name: servers.get(id) ?? id } : { id, os: process.platform }),
    bots: bots.map((bot) => botOf(bot, Object.values(looks.get(bot.id) ?? {}).join("|")))
  };
};

// src/bots/groups.ts
var GROUPS = _catch(array(_catch(object({ bots: array(string2()) }), { bots: [] })), []);
var savedGroups = async (orca) => GROUPS.parse(await orca.storage.get("groups")).map((group) => group.bots);
var withRoster = async (ids) => {
  const wanted = new Set(ids);
  return wanted.size ? (await once("bots", readRoster)).bots.filter((bot) => wanted.has(bot.id)) : [];
};

// src/orca/place.ts
var chatIn = (pane) => /^structured-agent-session-([\w-]+):/.exec(pane ?? "")?.[1] ?? null;
var placeIn = (agents, key) => {
  const found = agents.find((agent) => agent.orcaSessionId === key || agent.paneKey === key), chat = chatIn(found?.paneKey), [tabId, leafId] = found?.paneKey?.split(":") ?? [];
  if (!found?.worktreeId)
    return null;
  const space = { worktreeId: found.worktreeId, on: found.hostId || "local" };
  return chat ? { ...space, chat } : tabId && leafId ? { ...space, tabId, leafId } : null;
};
var windowHost = (hosts, host) => {
  const found = hosts.find(({ id, name, kind }) => kind === "environment" && (name === host || id === host));
  if (!found)
    throw new Error("등록된 컴퓨터를 찾지 못했습니다");
  return `runtime:${encodeURIComponent(found.id)}`;
};
var SHOWN = object({ reveal: object({ navigated: boolean2() }) });
var TABS = object({ tabs: array(looseObject({ type: string2(), id: string2(), sessionId: nullish2(string2()) })) });
var reveal = async (place, host, away, send = call) => {
  const { worktreeId, on } = place, worktree = `id:${worktreeId}`;
  const show = async (tab) => SHOWN.parse(await send("terminal.reveal", { worktreeId, ...tab, executionHostId: away ?? on })).reveal.navigated;
  if (!("chat" in place))
    return show({ tabId: place.tabId, leafId: place.leafId });
  const tabId = TABS.parse(await send("session.tabs.list", { worktree }, host)).tabs.find(({ type, sessionId }) => type === "agent-session" && sessionId === place.chat)?.id;
  if (!tabId || !await show({ tabId }))
    return false;
  await send("session.tabs.activate", { worktree, tabId, navigation: away ? "clients" : "host" }, host);
  return true;
};
var showPlace = async (key, host) => {
  const [{ agents }, away] = await Promise.all([get(READS.sessions(), host), host ? ask(["host", "list"], SHAPES.hosts, null).then(({ hosts }) => windowHost(hosts, host)) : null]), place = placeIn(agents, key);
  return !!place && reveal(place, host, away);
};

// src/work/workers.ts
var KEPT = 5000;
var AGAIN_MS3 = 60000;
var agentIn = (pane) => pane ? chatIn(pane) ?? pane : null;
var keys = new Map;
var workerNow = (dispatch) => keys.get(dispatch)?.key ?? null;
var workerOf = async (dispatch, host, read = get, now = Date.now()) => {
  const old = keys.get(dispatch);
  if (old && (old.key || now - old.at < AGAIN_MS3))
    return old.key;
  return once(`worker ${dispatch}`, async () => {
    const key = await read(READS.worker(dispatch), host).then(({ dispatch: item }) => agentIn(item.assigneePaneKey), () => null);
    keys = tail(put(keys, dispatch, { key, at: now }), KEPT);
    return key;
  });
};

// src/bots/link.ts
import { execFile as execFile2 } from "node:child_process";
import { promisify as promisify2 } from "node:util";
var exec2 = promisify2(execFile2);
var ID = /^[\w-]{1,128}$/;
var linkTo = (bot, item) => {
  if (!ID.test(bot) || !Number.isSafeInteger(item) || item < 1)
    throw new Error("링크로 열 수 없는 할 일입니다");
  return `orca://bot/${bot}?botItem=${item}`;
};
var openerOf = (link, platform = process.platform, bundle = BUNDLE, screen = !!(process.env.DISPLAY || process.env.WAYLAND_DISPLAY)) => platform === "darwin" ? ["/usr/bin/open", [...bundle ? ["-a", bundle] : [], link]] : platform === "win32" ? ["rundll32.exe", ["url.dll,FileProtocolHandler", link]] : screen ? ["xdg-open", [link]] : null;
var openLink = async (link, opener = openerOf(link)) => {
  if (!opener)
    throw new Error("이 컴퓨터에서는 플러그인이 링크를 열 수 없습니다");
  const [command, args] = opener;
  await exec2(command, [...args], { timeout: 9000, windowsHide: true });
};

// src/bots/open.ts
var OPEN = object({ bot: string2(), chat: nullish2(string2()), item: nullish2(number2()), dispatch: nullish2(string2()) });
var shown = (key, where, show) => show(key, where).catch((error) => {
  console.error("대화의 탭을 보이지 못했습니다:", messageOf(error));
  return false;
});
var openChat = async (host, { name, host: where }, chat, show = showPlace) => {
  const away = !!chat && !!where;
  if (away && await shown(chat, where, show))
    return { opened: true };
  const { worktrees } = await ask(["worktree", "ps"], SHAPES.spaces, where);
  const home = worktrees.find((space) => space.botHome && space.bot === name);
  if (!home)
    throw new Error("봇의 공간이 없습니다");
  if (chat)
    await ask(["bot", "chats", "open", chat, botArg(name), ...where ? [] : ["--focus"]], unknown(), where).catch((error) => console.error("대화 탭을 고르지 못했습니다:", messageOf(error)));
  if (!away || !await shown(chat, where, show))
    await host.call("workspace.open", { workspaceId: home.worktreeId });
  return { opened: true };
};
var openJob = async ({ host: where }, dispatch, show = showPlace, find = workerOf) => {
  const key = await find(dispatch, where);
  return { opened: !!key && await shown(key, where, show) };
};
var openAsk = async (host, bot, { item, chat }, open = openLink, talk = openChat) => {
  if (!item)
    return talk(host, bot, chat);
  try {
    await open(linkTo(bot.id, item));
    return { opened: true };
  } catch (error) {
    console.error("답하는 화면을 열지 못해 대화를 엽니다:", messageOf(error));
    return talk(host, bot, chat);
  }
};

// src/work/asks.ts
var questionOf = (question) => {
  const each = (question?.decisions ?? []).map((item) => item.question).filter(Boolean);
  return spoken(each.length ? each.join(" ") : question?.gist || question?.text || "", 240);
};
var asksOf = (items, now) => items.filter((item) => item.status === "needs_you" && !((item.snoozedUntil ?? 0) > now)).map((item) => ({ id: item.uid, number: item.number ?? null, title: mask(item.title), text: questionOf(item.question), at: item.updatedAt ?? null, chat: item.chat?.id ?? null })).sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
var HANDLES = /\s*\((?:(?:dispatch|run|task|orca_session_id):[\w-]+|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\)/gi;
var waitsOf = ({ items }, now) => items.filter((item) => item.status === "waiting" && item.wait?.text?.trim()).map((item) => ({ id: item.uid, title: mask(item.title), text: spoken((item.wait?.text ?? "").replace(HANDLES, ""), 240), at: item.wait?.at ?? null, wakes: (item.links ?? []).filter((link) => link.active && (link.wakesAt ?? 0) > now).map((link) => link.wakesAt ?? 0).sort((a, b) => a - b)[0] ?? null })).sort((a, b) => (b.at ?? 0) - (a.at ?? 0));

// src/orca/kids.ts
var text2 = nullish2(string2());
var KID = object({
  id: string2(),
  kind: literal("agent"),
  membership: literal("live"),
  state: _enum(["working", "waiting", "blocked"]),
  name: text2,
  description: text2,
  agentType: text2,
  firstObservedAt: nullish2(number2()),
  operation: _catch(nullish2(object({ toolName: text2 })), null)
});
var NONE = [];
var childrenOf = ({ children, subagentObservation }) => Array.isArray(children) && subagentObservation !== "unverifiable" ? children : [];
var kidsIn = (row) => {
  const children = childrenOf(row);
  if (!children.length)
    return NONE;
  const kids = children.flatMap((child) => {
    const { success, data } = KID.safeParse(child);
    return success ? [data] : [];
  });
  return kids.length ? kids.toSorted((a, b) => (a.firstObservedAt ?? 0) - (b.firstObservedAt ?? 0)) : NONE;
};
var LIVE = object({ membership: literal("live") });
var DONE = object({ state: literal("done") });
var isBehind = (row) => (row.status === undefined ? DONE.safeParse(row.mainAgent).success : row.status === "idle") && childrenOf(row).some((child) => LIVE.safeParse(child).success);
var kidsMark = (children) => Array.isArray(children) ? children.map((child) => [child?.id, child?.state, child?.membership]) : children;

// src/orca/limits.ts
var LIMIT = object({ resetsAt: number2(), continueAt: nullish2(number2()), state: nullish2(string2()) });
var LATE_MS2 = 600000;
var limitIn = (value) => {
  const { data } = value ? LIMIT.safeParse(value) : { data: undefined };
  return data ? { at: data.continueAt ?? data.resetsAt, auto: data.state === "scheduled" } : null;
};
var inForce = ({ at, auto }, now) => at + (auto ? LATE_MS2 : 0) > now;

// src/orca/signal.ts
var count = 0;
var change = () => ({ rev: count += 1, since: Date.now() });
var signalOf = ({ rev, since, turn, marks }) => {
  const of = (key) => marks.get(key ?? "") ?? null;
  return {
    rev,
    since,
    turn,
    of,
    at: (key) => of(key)?.at ?? null,
    busy: (key) => !!of(key)?.busy,
    kids: (key) => of(key)?.kids ?? [],
    behind: (key) => !!of(key)?.behind,
    limit: (key, now) => {
      const mark = of(key);
      return mark?.limit && !mark.busy && inForce(mark.limit, now) ? mark.limit : null;
    },
    lifted: (key, now) => {
      const limit = of(key)?.limit;
      return !!limit && !inForce(limit, now);
    }
  };
};
var markOf = (row, now) => ({ ...now, phase: JSON.stringify([row.status ?? row.state, row.awaitsAnswer, kidsMark(row.children), row.backgroundTasks]), at: typeof row.updatedAt === "number" ? row.updatedAt : null, busy: row.status === "working", limit: limitIn(row.usageLimitContinue), kids: kidsIn(row), behind: isBehind(row) });
var SESSION = looseObject({ sessionId: string2() });
var NEWS = union([
  object({ type: literal("snapshot"), sessions: array(SESSION), namingActiveSessionIds: optional(unknown()) }),
  object({ type: literal("status"), session: SESSION }),
  object({ type: literal("removed"), sessionIds: array(string2()) })
]);
var KNOWN = new Set(["snapshot", "status", "removed", "end"]);
var typeOf = (news) => typeof news === "object" && news !== null && ("type" in news) ? news.type : undefined;
var heard = (old, news) => {
  if (typeof typeOf(news) === "string" && !KNOWN.has(typeOf(news)))
    return old;
  const { success, data } = NEWS.safeParse(news);
  if (!success)
    return;
  if (data.type !== "snapshot" && !old)
    return null;
  if (data.type === "snapshot" && !data.sessions.length && (old || data.namingActiveSessionIds !== undefined))
    return old;
  const now = change(), marks = old?.marks ?? new Map;
  if (data.type === "snapshot")
    return { ...now, turn: now.rev, marks: new Map([...marks, ...data.sessions.map((row) => [row.sessionId, markOf(row, now)])]) };
  if (data.type === "removed")
    return { ...now, turn: now.rev, marks: new Map([...marks].filter(([id]) => !data.sessionIds.includes(id))) };
  const { sessionId } = data.session, mark = markOf(data.session, now);
  return { ...now, turn: marks.get(sessionId)?.phase === mark.phase ? old?.turn ?? now.rev : now.rev, marks: put(marks, sessionId, mark) };
};
var tellTime = (host, old, next) => {
  if (!host || !old || !next || old === next)
    return;
  const times = [...next.marks].flatMap(([key, { at }]) => {
    const mark = old.marks.get(key);
    return mark?.at && at && at > mark.at ? [at] : [];
  });
  if (times.length)
    learn(host, Math.max(...times));
};
var FEED = "agentSession.subscribeStatus";
var AGAIN_MS4 = 60000;
var feeds = new Map;
var deaf = new Map;
var follow = (host) => {
  const owner = {}, mine = () => {
    const feed = feeds.get(host);
    return feed?.owner === owner ? feed : null;
  };
  const end = () => {
    if (mine())
      feeds = drop(feeds, host);
  };
  const refuse = (why) => {
    end();
    deaf = put(deaf, host, Date.now() + AGAIN_MS4);
    console.error("상태 소식을 받지 못해 직접 묻습니다:", why);
  };
  const on = (news) => {
    const feed = mine(), state = feed && heard(feed.state, shifted(news, offsetOf(host)));
    if (!feed)
      return;
    tellTime(host, feed.state, state);
    if (state === undefined)
      refuse("더 오지 않거나 모양이 달라졌습니다");
    else
      feeds = put(feeds, host, { owner, state });
  };
  feeds = put(feeds, host, { owner, state: null });
  try {
    if (!subscribe(host, FEED, { on, off: () => {
      if (mine()?.state)
        end();
      else if (mine())
        refuse("받아들이지 않았습니다");
    } }))
      end();
  } catch (error) {
    refuse(messageOf(error));
  }
};
var asked = new Map;
var met = new Set;
var compare = (old, agents) => {
  const rows = new Map(agents.flatMap((agent) => {
    const text = JSON.stringify(agent);
    return [agent.orcaSessionId, agent.paneKey].flatMap((key) => key ? [[key, { agent, text }]] : []);
  }));
  if (old && rows.size === old.rows.size && [...rows].every(([key, { text }]) => old.rows.get(key) === text))
    return old;
  const now = change(), marks = new Map([...rows].map(([key, { agent, text }]) => {
    const mark = old?.marks.get(key);
    return [key, mark && old?.rows.get(key) === text ? mark : markOf(agent, now)];
  }));
  const same = !!old && marks.size === old.marks.size && [...marks].every(([key, { phase }]) => old.marks.get(key)?.phase === phase);
  return { ...now, turn: same ? old.turn : now.rev, marks, rows: new Map([...rows].map(([key, { text }]) => [key, text])) };
};
var readSignal = async (host, read = get) => {
  if (host && held(host) && (deaf.get(host) ?? 0) < Date.now()) {
    if (!feeds.has(host))
      follow(host);
    const feed = feeds.get(host);
    stay(host);
    if (feed)
      return feed.state && signalOf(feed.state);
  }
  if (host && !met.has(host)) {
    met = add(met, host);
    return null;
  }
  try {
    const { agents } = await read(READS.working(), host), rows = agents.length ? (await read(READS.states(), host)).worktrees.flatMap((item) => item.agents) : [], next = compare(asked.get(host), rows);
    tellTime(host, asked.get(host), next);
    asked = put(asked, host, next);
    return signalOf(next);
  } catch (error) {
    asked = drop(asked, host);
    if (isAway(error))
      throw error;
    console.error("무엇이 달라졌는지 알지 못해 모두 읽습니다:", messageOf(error));
    return null;
  }
};
var SAFE_MS = 60000;
var LIVE_MS = 1e4;
var SETTLE_MS = 1500;
var marksOf = (signal, keys) => keys.map((key) => signal.of(key)?.rev ?? "").join();
var still = (kept, now, time, limit = SAFE_MS) => !!kept && !!now && kept.mark === now.rev && kept.at - now.since >= SETTLE_MS && time - kept.at < limit;
var quiet = (kept, now, time) => !!kept && !!now && still(kept, now, time, Math.min(SAFE_MS, Math.max(LIVE_MS, kept.at - Math.min(now.since, now.at ?? now.since))));

// src/work/items.ts
var jobsIn = (item) => (item.links ?? []).filter((link) => link.kind === "dispatch");
var turnedAt = (item, state) => {
  const { closedAt, createdAt, updatedAt, wait } = item, begun = Math.max(0, ...jobsIn(item).map((link) => link.startedAt ?? 0)) || null;
  return { done: closedAt ?? updatedAt, waiting: wait?.at ?? updatedAt, needs_you: updatedAt, working: begun ?? createdAt ?? updatedAt, planned: createdAt ?? updatedAt }[state] ?? null;
};
var PARENT = /^\s*parent\s*[:：]\s*#?0*(\d{1,9})\b/i;
var STATES = { planned: "planned", working: "working", in_progress: "working", waiting: "waiting", needs_you: "needs_you", done: "done" };
var itemsOf = (items) => items.flatMap((item) => {
  const state = STATES[item.status], under = PARENT.exec(item.description ?? "")?.[1];
  if (!state)
    return [];
  const note = state === "done" ? item.closeNote : state === "waiting" ? item.wait?.text?.replace(HANDLES, "") : null;
  return [{
    id: item.uid,
    number: item.number ?? null,
    title: mask(item.title),
    state,
    under: under ? Number(under) : null,
    jobs: [...new Set(jobsIn(item).flatMap((link) => [link.ref, link.latest].flatMap((id) => id || [])))],
    chat: item.chat?.id ?? null,
    goal: spoken(item.doneMeans, 240) || null,
    note: spoken(note, 240) || null,
    at: turnedAt(item, state),
    made: item.createdAt ?? null
  }];
});
var linkItems = (bots) => {
  const all = [...new Map(bots.flatMap(({ id, items }) => items.map((item) => [item.id, { ...item, bot: id }])).toReversed()).values()].toReversed(), byNumber = Map.groupBy(all, (item) => item.number);
  const upOf = ({ under }) => {
    const [up, ...more] = under === null ? [] : byNumber.get(under) ?? [];
    return more.length ? undefined : up;
  };
  const loops = (item, seen = []) => {
    const up = upOf(item);
    return !!up && (seen.includes(up.id) || up.id === item.id || loops(up, [...seen, item.id]));
  };
  return all.map((item) => {
    const { under: _under, ...rest } = item;
    return { ...rest, parent: loops(item) ? null : upOf(item)?.id ?? null };
  });
};
var LEADING = /^\s*(?:(?:업무|항목|할\s?일|작업|(?:work\s?)?item|task)\s*(#\d{1,9}|\d{2,9})|(\d{3,9}))(?![\p{L}\p{N}%]|[./:~-]\p{N})/iu;
var numbered = (items) => {
  const byNumber = Map.groupBy(items.filter((item) => item.number !== null && item.state !== "done"), (item) => item.number);
  return (title) => {
    const found = LEADING.exec(title ?? ""), [item, other] = found && byNumber.get(Number((found[1] ?? found[2])?.replace("#", ""))) || [];
    return item && !other ? item : null;
  };
};
var QUIET = 40;
var liveWith = (works) => {
  const jobs = new Set(works.flatMap((work) => work.dispatch ?? [])), chats = new Set(works.filter((work) => work.kind === "chat").map((work) => work.id)), named = new Set(works.flatMap((work) => work.about ?? []));
  return (item) => named.has(item.id) || item.jobs.some((job) => jobs.has(job)) || item.state === "working" && !!item.chat && chats.has(item.chat);
};
var itemsFor = (members, items, works) => {
  const byId = new Map(items.map((item) => [item.id, item])), rootOf = (item) => {
    const up = item.parent ? byId.get(item.parent) : undefined;
    return up ? rootOf(up) : item;
  };
  const trees = Map.groupBy(items, (item) => rootOf(item).id), isLive = liveWith(works);
  const shared = [...trees.values()].filter((tree) => tree.length > 1 && tree.some((item) => members.includes(item.bot)) && tree.some((item) => item.state !== "done")).flat();
  const quiet = items.filter((item) => members.includes(item.bot) && (item.state === "waiting" || item.state === "working")).sort((a, b) => (b.at ?? 0) - (a.at ?? 0)).slice(0, QUIET);
  return [...new Set([...shared, ...items.filter(isLive), ...quiet])];
};

// src/work/lists.ts
var ENDED = new Set(["completed", "done", "failed", "stopped", "canceled", "cancelled"]);
var ended = (job) => ENDED.has(job.state);
var HERE_MS = 2500;
var AWAY_MS = 20000;
var MOVED_MS = 5000;
var BUSY_MS = 8000;
var lists = new Map;
var working = new Map;
var shared = new Set;
var marked = (signal, { chats, jobs }) => signal && marksOf(signal, [...chats.map((chat) => chat.id), ...jobs.filter((job) => !ended(job)).map((job) => job.dispatch && workerNow(job.dispatch))]);
var dueOf = ({ at, worked, marks, moved, bot, whole }, signal, now) => {
  const age = now - at, soon = bot.host ? MOVED_MS : HERE_MS;
  if (bot.partial)
    return age < HERE_MS ? null : "all";
  if (whole !== shared.has(bot.host) || moved === "all" && age >= soon)
    return "all";
  if (age >= (!signal ? bot.host ? AWAY_MS : HERE_MS : marks !== marked(signal, bot) ? bot.host ? AWAY_MS : BUSY_MS : bot.asks.length ? bot.host ? AWAY_MS : MOVED_MS : SAFE_MS))
    return "all";
  return moved === "jobs" && now - worked >= soon ? "jobs" : null;
};
var isMates = ({ homeOf }) => !!homeOf && homeOf !== "owner";
var timeOf = (value) => value == null ? null : typeof value === "number" ? value : Date.parse(value) || null;
var readJobs = async ({ id, name, host }, ask) => {
  const work = await ask(READS.jobs({ id, name }), host).catch((error) => isClosed(error) ? { items: [] } : null);
  return work && work.items.flatMap((job) => job.state ? [{
    id: job.id,
    bot: id,
    host,
    title: mask(job.title),
    note: job.progressNote ? { text: spoken(job.progressNote, 240), at: job.progressUpdatedAt ?? null } : null,
    agent: job.agent ?? "",
    where: mask(job.workspace),
    state: job.state,
    at: job.startedAt ?? null,
    dispatch: job.dispatchId ?? null,
    source: job.source?.title ?? null
  }] : []);
};
var joined = (...lists) => [...new Map(lists.flat().map((item) => [item.id, item])).values()];
var readDoing = async (who, ask) => {
  const found = await ask(READS.doing(who), who.host), asking = found.items.filter((item) => item.status === "needs_you").length;
  if (found.items.length < MOST || (found.counts?.needs_you ?? MOST) <= asking)
    return found;
  const { items } = await ask(READS.asks(who), who.host);
  return { ...found, items: [...items, ...found.items.filter((item) => item.status !== "needs_you")] };
};
var PAGES = 5;
var readClosed = async (who, ask, pages, cursor) => {
  const { items, nextCursor } = await ask(READS.closed(who, cursor), who.host), found = itemsOf(items);
  if (!nextCursor || pages <= 1)
    return { items: found, more: !!nextCursor };
  const rest = await readClosed(who, ask, pages - 1, nextCursor);
  return { items: [...found, ...rest.items], more: rest.more };
};
var closedOf = (seen, found) => {
  if (!found)
    return seen;
  const oldest = Math.min(...found.items.map((item) => item.at ?? Infinity));
  return found.more ? joined(seen.filter((item) => item.under !== null && (item.at ?? 0) < oldest), found.items) : found.items;
};
var readItems = async (who, old, now, ask) => {
  const { host } = who, whole = shared.has(host), none = { waits: [], held: 0, items: [], sure: true }, keyOf = (counts) => counts ? `${whole} ${JSON.stringify(counts)}` : null, kept = (state) => (old?.later ?? []).filter((item) => item.state === state);
  const read = async () => {
    const [found, planned, closed] = await Promise.all([
      ask(READS.waits(who), host),
      whole || !old ? ask(READS.planned(who), host).then(({ items }) => itemsOf(items), () => null) : [],
      whole ? readClosed(who, ask, old?.whole ? 1 : PAGES).catch(() => null) : { items: [], more: false }
    ]);
    return { waits: waitsOf(found, now).slice(0, 5), held: found.counts?.waiting ?? found.items.length, items: joined(closedOf(kept("done"), closed), planned ?? kept("planned"), itemsOf(found.items)), sure: !!planned && !!closed };
  };
  const asked = readDoing(who, ask).catch((error) => isMissing(error) || isClosed(error) ? { items: [], counts: null, closed: isClosed(error) } : null);
  const [found, first] = await Promise.all([asked, old ? null : read().catch(() => null)]), counts = keyOf(found?.counts), doing = itemsOf(found?.items ?? []), base = { found, doing, whole, sure: true };
  const noted = (items) => {
    if (items.some((item) => item.under !== null))
      shared = add(shared, host);
  };
  noted([...doing, ...first?.items ?? []]);
  if (found?.counts && !found.counts.waiting && !whole)
    return { ...base, waiting: none, counted: { counts, at: now } };
  if (old && counts !== null && counts === old.counted.counts && now - old.counted.at < SAFE_MS)
    return { ...base, waiting: null, counted: old.counted };
  const waiting = first ?? await read().catch(() => null);
  noted(waiting?.items ?? []);
  return { ...base, waiting, sure: waiting?.sure ?? true, counted: { counts: waiting?.sure ? counts : null, at: now } };
};
var aside = new Map;
var freshening = new Set;
var readAside = async (host, bots, ask = get, now = Date.now()) => {
  if (!shared.has(host))
    return [];
  const load = (list) => pool(list, 6, async (who) => {
    const old = aside.get(who.id), { found, doing, whole, waiting, counted } = await readItems(who, old, now, ask), later = waiting?.items ?? old?.later ?? [];
    aside = put(aside, who.id, { at: now, later, whole, counted, items: found ? joined(later, doing) : old?.items ?? [] });
  });
  const stale = bots.filter(({ id }) => {
    const old = aside.get(id);
    return old && now - old.at >= AWAY_MS;
  });
  if (stale.length && !freshening.has(host)) {
    freshening = add(freshening, host);
    load(stale).catch(() => null).finally(() => {
      freshening = new Set([...freshening].filter((other) => other !== host));
    });
  }
  await load(bots.filter(({ id }) => !aside.has(id)));
  return bots.map(({ id }) => ({ id, items: aside.get(id)?.items ?? [] }));
};
var readBot = async (who, signal = null, ask = get) => {
  const { id, name, host } = who, old = lists.get(id), at = Date.now(), due = old ? dueOf(old, signal, at) : "all";
  if (old && !due)
    return old.bot;
  if (old && due === "jobs") {
    const jobs = await readJobs(who, ask), bot = { ...old.bot, jobs: jobs ?? old.bot.jobs };
    lists = put(lists, id, { ...old, worked: at, moved: jobs ? null : "jobs", bot });
    return bot;
  }
  const [chats, jobs, { found, doing, whole, waiting, sure, counted }] = await Promise.all([ask(READS.chats({ id, name }), host).catch(() => null), readJobs(who, ask), readItems(who, old, at, ask)]);
  const later = waiting?.items ?? old?.later ?? [];
  const bot = {
    id,
    host,
    partial: !chats || !jobs || !found,
    asksRead: !!found && !(("closed" in found) && found.closed),
    chats: (chats?.chats ?? []).filter((chat) => !chat.closed),
    asks: found ? asksOf(found.items, at) : old?.bot.asks ?? [],
    waits: waiting?.waits ?? old?.bot.waits ?? [],
    held: waiting?.held ?? old?.bot.held ?? 0,
    seen: Math.max(0, ...(chats?.chats ?? []).map((chat) => timeOf(chat.lastActivityAt) ?? 0)) || null,
    jobs: jobs ?? [],
    items: found ? joined(later, doing) : old?.bot.items ?? joined(later),
    done: !found ? old?.bot.done ?? null : ("closed" in found) && found.closed ? 0 : found.counts ? found.counts.done ?? 0 : null
  };
  lists = put(lists, id, { at, worked: at, marks: marked(signal, bot), moved: sure ? null : "all", bot, later, whole, counted });
  return bot;
};
var readBots = async (host, bots, signal, ask = get) => {
  const known = shared.has(host), found = await pool(bots, 8, (bot) => readBot(bot, signal, ask));
  return known === shared.has(host) ? found : pool(bots, 8, (bot) => readBot(bot, signal, ask));
};
var recent = (id, maxAge) => {
  const old = lists.get(id);
  return old && Date.now() - old.at < maxAge ? old.bot : null;
};
var watchLists = (host, { working: agents, names }, bots) => {
  const old = working.get(host), next = new Set(agents.flatMap((agent) => agent.orcaSessionId ?? []));
  working = put(working, host, next);
  if (!old)
    return;
  const moved = [...new Set([...next, ...old])].filter((id) => old.has(id) !== next.has(id));
  if (!moved.length)
    return;
  const chats = new Map(bots.flatMap((bot) => bot.chats.map((chat) => [chat.id, bot.id]))), spaces = new Map(names.flatMap(({ id, where }) => id && where ? [[id, where]] : []));
  const homes = new Map([...chats].flatMap(([chat, bot]) => {
    const where = spaces.get(chat);
    return where ? [[where, bot]] : [];
  }));
  const workers = new Map(bots.flatMap((bot) => bot.jobs.flatMap((job) => {
    const key = job.dispatch && workerNow(job.dispatch);
    return key ? [[key, bot.id]] : [];
  })));
  const owners = new Set(moved.map((id) => chats.get(id) ?? workers.get(id) ?? homes.get(spaces.get(id) ?? ""))), busy = new Set(owners.has(undefined) ? bots.filter((bot) => bot.chats.some((chat) => next.has(chat.id) || old.has(chat.id)) || bot.jobs.some((job) => !ended(job))).map((bot) => bot.id) : []);
  lists = new Map([...lists].map(([id, item]) => [id, item.bot.host !== host ? item : owners.has(id) ? { ...item, moved: "all" } : busy.has(id) ? { ...item, moved: item.moved ?? "jobs" } : item]));
};

// src/alert/words.ts
var WORDS2 = {
  ko: { link: "(링크)", count: (n) => `내 답 필요 ${n}건`, title: (bot) => `${bot} · 내 답 필요`, more: (n) => `그 밖에 ${n}건` },
  en: { link: "(link)", count: (n) => `${n} need${n === 1 ? "s" : ""} you`, title: (bot) => `${bot} needs your answer`, more: (n) => `and ${n} more` }
};
var wordsFor = (lang) => WORDS2[lang];
var langOf = (saved, locale = Intl.DateTimeFormat().resolvedOptions().locale) => saved === "ko" || saved === "en" ? saved : locale.startsWith("ko") ? "ko" : "en";

// src/alert/alert.ts
var ITEM = "asks";
var TIP = 256;
var NAMED = 4;
var cut2 = (text, max, lang) => {
  const plain = text.replaceAll(LINK, wordsFor(lang).link);
  return plain.length > max ? `${plain.slice(0, max - 1)}…` : plain;
};
var inOrder = (asks) => asks.toSorted((a, b) => (a.at ?? 0) - (b.at ?? 0));
var withBot = ({ id, name }, asks) => asks.map((ask) => ({ ...ask, bot: id, name }));
var fromFlow = ({ groups, people, partial, off }, picked, before) => {
  const open = people.filter((bot) => !off.includes(bot.host)), names = new Map(open.map((bot) => [bot.id, bot.name])), found = groups.flatMap((group) => group.bots).filter((bot) => names.has(bot.id) && !partial.includes(bot.id)), read = new Set(found.map((bot) => bot.id));
  return { read, asks: inOrder([...found.flatMap(({ id, asks }) => withBot({ id, name: names.get(id) ?? "" }, asks)), ...before.filter((ask) => !read.has(ask.bot) && names.has(ask.bot) && picked.includes(ask.bot))]) };
};
var keyOf = (ask) => `${ask.id} ${ask.text}`;
var knownAfter = (known, { asks, read }) => new Map([...known, ...[...read].map((bot) => [bot, new Set(asks.filter((ask) => ask.bot === bot).map(keyOf))])]);
var itemOf = (asks, lang) => {
  if (!asks.length)
    return { id: ITEM, visible: false };
  const t = wordsFor(lang), left = asks.length - NAMED;
  return { id: ITEM, visible: true, icon: "bell", tone: "warning", text: t.count(asks.length), tooltip: cut2([...asks.slice(0, NAMED).map((ask) => `${ask.name}: ${ask.title}`), ...left > 0 ? [t.more(left)] : []].join(" · "), TIP, lang) };
};
var noticeOf = (asks, known, lang) => {
  const [first, ...rest] = asks.filter((ask) => known.get(ask.bot)?.has(keyOf(ask)) === false), t = wordsFor(lang);
  return first ? { title: t.title(first.name), body: [cut2(first.title, 120, lang), ...rest.length ? [t.more(rest.length)] : []].join(" · ") } : null;
};

// src/alert/watch.ts
var EVERY_MS = 60000;
var FRESH_MS = 25000;
var SOON_MS2 = 1500;
var HIDDEN = itemOf([], "en");
var WATCHED = new Set(["groups", "notify", "lang"]);
var readAsks = async ({ id, name, host }, read = get) => {
  const old = recent(id, FRESH_MS);
  if (old?.asksRead)
    return old.asks;
  return reach(host, () => read(READS.asks({ id, name }), host), () => knock(host)).then(({ items }) => asksOf(items, Date.now()), (error) => {
    if (isMissing(error))
      return [];
    if (isClosed(error))
      return null;
    throw error;
  });
};
var watchAsks = (orca) => {
  let known = new Map, waiting = [], shown = JSON.stringify(HIDDEN), timer;
  const tell = async (look) => {
    const { asks } = look;
    const [notify, saved] = await Promise.all([orca.storage.get("notify"), orca.storage.get("lang")]), lang = langOf(saved), notice = notify === true ? noticeOf(asks, known, lang) : null, item = itemOf(asks, lang);
    waiting = asks;
    known = knownAfter(known, look);
    if (JSON.stringify(item) !== shown)
      await orca.host.call("statusBar.update", item);
    shown = JSON.stringify(item);
    if (notice)
      await orca.host.call("notifications.show", notice);
  };
  const look = async () => {
    const bots = await withRoster((await savedGroups(orca)).flat());
    const found = await pool(bots, 4, async (bot) => readAsks(bot).then((asks) => ({ bot: bot.id, ok: !!asks, asks: withBot(bot, asks ?? []) }), () => ({ bot: bot.id, ok: false, asks: waiting.filter((ask) => ask.bot === bot.id) })));
    await tell({ asks: inOrder(found.flatMap((item) => item.asks)), read: new Set(found.filter((item) => item.ok).map((item) => item.bot)) });
  };
  const safely = (run) => once("asks", run).catch((error) => console.error("답이 필요한 일을 확인하지 못했습니다:", messageOf(error)));
  const plan = (ms) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      safely(look).finally(() => plan(EVERY_MS));
    }, ms);
  };
  orca.commands.register("asks.open", async () => {
    const { bots } = await once("bots", readRoster).catch(failing("봇 목록 조회 실패"));
    for (const ask of waiting) {
      const bot = bots.find((item) => item.id === ask.bot);
      if (bot && await openAsk(orca.host, bot, { item: ask.number, chat: ask.chat }).then(({ opened }) => opened, (error) => {
        console.error("대화를 열지 못해 다음 것을 엽니다:", messageOf(error));
        return false;
      }))
        return;
    }
  });
  orca.storage.onDidChange(({ key }) => {
    if (WATCHED.has(key))
      plan(SOON_MS2);
  });
  safely(async () => {
    await orca.host.call("statusBar.update", HIDDEN);
  });
  plan(SOON_MS2);
  return { seen: (flow, picked) => {
    safely(() => tell(fromFlow(flow, picked, waiting)));
    plan(EVERY_MS);
  } };
};

// src/util/start.ts
var startOf = ({ by, root }) => root ? root.by : by;

// src/mail/notices.ts
var LIMIT2 = new Set(["Worker hit its usage limit", "Worker is still on its usage limit"]);
var TASK = /\b(?:while running|on) task "(.+?)(?:" \(task_|$)/m;
var limitNotice = (title, body) => LIMIT2.has(title?.trim() ?? "") ? subject(TASK.exec(body ?? "")?.[1] ?? "") : null;

// src/work/channel.ts
var HEAD = /^\[Orca: [^\n]* · /;
var THEIRS = "[Orca: their message]";
var OWNER = /\(your owner\)(?=\]| · )/;
var PROXY = "written for them by";
var quotesIn = (text) => {
  const open = /\]\s+(<{3,})(?=\s)/.exec(text), mark = open?.[1];
  if (!open || !mark)
    return [];
  const rest = text.slice(open.index + open[0].length), close = new RegExp(`\\s>{${mark.length}}(?!\\S)`).exec(rest);
  return [{ label: text.slice(text.lastIndexOf("[Orca: ", open.index), open.index + 1), text: rest.slice(0, close?.index).trim() }, ...close ? quotesIn(rest.slice(close.index + close[0].length)) : []];
};
var channelOf = (text) => {
  if (!HEAD.test(text))
    return null;
  const next = text.indexOf("[Orca: ", 1), head = text.slice(0, next < 0 ? undefined : next).split(`
`)[0]?.split(/\s+<{3,}/)[0]?.trim() ?? "";
  const quotes = quotesIn(text), theirs = quotes.filter(({ label }) => label === THEIRS), said = theirs.length ? theirs : quotes.filter(({ label }) => label === head);
  return { mine: OWNER.test(head) && !head.includes(PROXY), text: said.map((quote) => quote.text).join(`

`) };
};

// src/work/asked.ts
var MAIL = /^─+ From: [^\n]*?\((\w+)\) ─+\s*Subject: ([^\n]*)/gm;
var BUNDLE2 = /^\[Orca: \d+ messages?\b[^\]\n]*\]\s*/;
var AUTO = /^(?:\/[^\s\/]+\s*$|\/(?:model|compact|effort|config|resume|rename|add-dir|permissions|agents|mcp|plugin|memory|export|theme|color)\s|Orca: |Continue where you left off\.|This session is being continued from|\[Request interrupted|\[Orca: [^\]\n]*\]\s*$|<(?:task-notification|system-reminder|local-command|command-)[\w-]*>)/;
var ITEM2 = /^─+ From: ORCA:ITEMS [\s\S]*?\(item \d+ "(.+?)"\)/;
var PICTURE2 = /\[image(?: #\d+)?\]/gi;
var picturesIn = (text) => {
  const found = text.match(PICTURE2) ?? [], numbered = new Set(found.filter((item) => item.includes("#")).map((item) => item.toLowerCase())).size;
  return Math.max(numbered, found.filter((item) => !item.includes("#")).length);
};
var NOTE = /^(?:\[Orca: [^\]\n]*\]\s*)+/;
var MATE = /teammates? your owner shared you with/;
var OWNER2 = "this message is from your owner, in ";
var GIVEN = /^\[Orca: your owner just handed you the workspace ([^\n]+?) \(id:/;
var WORDS3 = "Your owner's words:";
var LONG = 250;
var SIGN = 180;
var HEAD2 = 60;
var flat = (text) => text.replace(/\s+/g, " ").trim();
var heads = new WeakMap;
var headOf = (plan) => {
  const head = heads.get(plan) ?? flat(plan.prompt).slice(0, HEAD2);
  heads.set(plan, head);
  return head;
};
var moreOf = ({ text, body }) => body && body.replace(/\s+/g, " ") !== text ? body : null;
var firstLine = (text) => mask(text.trim().split(`
`)[0], 60);
var said = (kind, text) => ({ kind, title: firstLine(text), text: spoken(text), at: null, ...kind === "direct" ? { body: bodyOf(text) } : {} });
var typed = (text) => {
  const pictures = picturesIn(text), words = text.replace(PICTURE2, " ").trim();
  return { ...said("direct", words), ...pictures ? { pictures } : words.length > LONG ? { long: true } : {} };
};
var askedOf = ({ texts, ...where }) => {
  const text = texts.find((item) => item?.trim() && !AUTO.test(item.trim()));
  return text ? { ...sortOut(text, where), sign: flat(text).slice(0, SIGN) } : null;
};
var givenIn = (text) => {
  const name = GIVEN.exec(text.trimStart())?.[1], at = text.indexOf(WORDS3);
  return name === undefined ? null : at < 0 ? name : text.slice(at + WORDS3.length).trim() || name;
};
var sortOut = (text, { bot, chat, plans, runs }) => {
  const line = flat(text), plan = plans.find((item) => {
    const head = item.bot === bot ? headOf(item) : "";
    return head && line.startsWith(head);
  });
  if (plan)
    return { kind: "schedule", title: mask(plan.name, 60), text: spoken(text), at: Math.max(0, ...runs.filter((run) => run.plan === plan.id && run.chat === chat).map((run) => run.at)) || null };
  const letter = text.replace(BUNDLE2, ""), mail = letter.startsWith("─") ? [...letter.matchAll(MAIL)].at(-1) : null;
  if (mail) {
    const title = limitNotice(mail[2], letter.slice(mail.index)) ?? subject(ITEM2.exec(mail[0])?.[1] ?? mail[2]);
    return { kind: mail[1] === "worker_done" ? "report" : "message", title, text: title, at: null, .../^\s*Re:/i.test(mail[2] ?? "") ? { reply: true } : {} };
  }
  const given = givenIn(text);
  if (given)
    return said("direct", given);
  const channel = channelOf(text), note = text.match(NOTE)?.[0] ?? "", words = text.slice(note.length);
  return channel ? said(channel.mine ? "direct" : "message", channel.text) : note.includes(OWNER2) ? { ...typed(words), mine: true } : MATE.test(note) ? said("message", words) : typed(words);
};
var SENT = /^─+ From: [^\n]*?\(orca_session_id:([\w-]+)\) \((\w+)\) ─+\s*Subject: ([^\n]*)/gm;
var handedIn = (texts) => texts.flatMap((text) => [...(text ?? "").replace(BUNDLE2, "").matchAll(SENT)].reverse().flatMap(([, chat = "", kind, title = ""]) => kind === "worker_done" || /^\s*Re:/i.test(title) || !title.trim() ? [] : [{ chat, title: subject(title) }]))[0] ?? null;
var nextOf = (plans, { id, paused }, now) => plans.filter((plan) => !paused && plan.bot === id && plan.enabled && !plan.checks && plan.next > now).map((plan) => ({ at: plan.next, title: mask(plan.name, 60) })).sort((a, b) => a.at - b.at)[0] ?? null;
var WATCH_MS = 15000;
var watcher = () => {
  let bots = new Map, asks = new Map, tasks = new Map;
  return {
    task: (chat, found) => {
      if (found)
        tasks = put(tasks, chat, found);
      return found ?? tasks.get(chat) ?? null;
    },
    recall: (chat, asked) => {
      const old = asks.get(chat)?.asked;
      return old && asked && old.sign === asked.sign ? old : asked;
    },
    startOf: ({ bot, chat, asked }, now) => {
      const old = asks.get(chat), at = old && old.asked.sign === asked.sign ? old.at : now - (bots.get(bot) ?? 0) < WATCH_MS ? now : null;
      asks = put(asks, chat, { asked, at });
      return at;
    },
    done: (seen, working, now) => {
      bots = new Map([...bots, ...seen.map((bot) => [bot, now])]);
      asks = new Map([...asks].filter(([chat]) => working.has(chat)));
      tasks = new Map([...tasks].filter(([chat]) => working.has(chat)));
    }
  };
};

// src/work/heard.ts
var CLOSE = 45000;
var KEEP2 = 300;
var linesOf = ({ entries }, where) => entries.flatMap(({ role, text }) => role === "user" && text ? [{
  sign: `${text.length} ${text.slice(0, 80)}`,
  asked: askedOf({ ...where, texts: [text] }),
  since: null,
  by: null,
  mark: null
}] : []);
var knownIn = (old, fresh) => {
  const from = old.findIndex((_, i) => old.length - i <= fresh.length && old.slice(i).every((line, k) => line.sign === fresh[k]?.sign));
  return from < 0 ? null : old.length - from;
};
var LOST = [0, 1, 2, 3];
var joinLines = (old, fresh, last, now) => {
  const known = LOST.filter((lost) => lost < old.length).map((lost) => knownIn(old.slice(0, old.length - lost), fresh)).find((count) => count !== null) ?? null;
  return [...old, ...fresh.slice(known ?? 0).map((line) => ({ ...line, since: known === null ? null : last, by: now }))].slice(-KEEP2);
};
var grouped = new WeakMap;
var titlesOf = (letters) => {
  const titles = grouped.get(letters) ?? Map.groupBy(letters, (letter) => letter.title);
  grouped.set(letters, titles);
  return titles;
};
var markLines = (lines, letters) => {
  const titles = titlesOf(letters), same = lines.map(({ asked }) => asked?.kind === "message" || asked?.kind === "report" ? titles.get(asked.title) ?? [] : []);
  const votes = Map.groupBy(same.flatMap((found) => [...new Set(found.map((letter) => letter.to))]), (to) => to), address = [...votes].sort((a, b) => b[1].length - a[1].length)[0]?.[0];
  return lines.map((line, i) => {
    const found = (same[i] ?? []).filter((letter) => letter.to === address);
    return line.mark === null && found.length === 1 ? { ...line, mark: found[0]?.at ?? null } : line;
  });
};
var known = new WeakMap;
var heardIn = (lines, bot, chat) => {
  const found = known.get(lines) ?? saidIn(lines, bot, chat);
  known.set(lines, found);
  return found;
};
var times = (values) => values.filter((value) => value != null);
var saidIn = (lines, bot, chat) => lines.flatMap(({ asked, since, by }, i) => {
  const at = by !== null && since !== null && by - since < CLOSE ? by : null;
  if (asked?.kind !== "direct" || !(asked.text || asked.pictures) || asked.long && at === null)
    return [];
  const after = Math.max(0, ...times([since, ...lines.slice(0, i).map((line) => line.mark)])), before = Math.min(Infinity, ...times([by, ...lines.slice(i + 1).map((line) => line.mark)]).filter((time) => time > after));
  return [{ id: `${chat} ${asked.text.slice(0, 60)}`, bot, chat, sign: asked.sign ?? "", text: asked.text, body: moreOf(asked), ...asked.pictures ? { pictures: asked.pictures } : {}, at, after: after || null, before: before === Infinity ? null : before }];
});
var linkedIn2 = ({ works, handoffs, members }) => {
  const pairs = [...works.flatMap(({ bot, by }) => by ? [[by.from, bot]] : []), ...handoffs.map((item) => [item.from, item.to])].filter(([from, to]) => from !== to && members.includes(from));
  return [...new Set(pairs.flat())];
};
var MOST3 = 5;
var RECENT = 30 * 60000;
var FAR = 12 * 3600000;
var show = ({ id, bot, chat, text, body, pictures, at, after, before }, until) => ({ id, bot, chat, text, body, ...pictures ? { pictures } : {}, exact: at !== null, at: Math.max(after ?? 0, at !== null && at <= until ? at : Math.min(at ?? before ?? until, until) - 1) });
var recentIn = (heard, now) => heard.filter((item) => now - (item.at ?? item.after ?? 0) < RECENT).map((item) => ({ ...show(item, now), at: Math.min(item.at ?? item.before ?? now, now) }));
var inOrder2 = (told, heard) => {
  const places = new Map([...heard.values()].flatMap((items) => items.map((item, i) => [item.id, i]))), place = (item) => places.get(item.id) ?? 0;
  return told.map((item) => ({ ...item, at: Math.min(item.at, ...told.filter((other) => other.chat === item.chat && place(other) > place(item)).map((other) => other.at - (place(other) - place(item)))) }));
};
var toldFor = (group, heard, now) => {
  const linked = new Set(linkedIn2(group)), of = (bot) => linked.has(bot) ? heard.get(bot) ?? [] : [];
  const before = (bot, until, chat = null) => of(bot).filter((item) => {
    if (chat && item.chat !== chat)
      return false;
    const from = item.after ?? item.at ?? item.before;
    return from !== null && from <= until && until - from < FAR;
  }).slice(-1).map((item) => show(item, until));
  const handed = (bot, until) => group.handoffs.filter((item) => item.to === bot && item.at <= until).slice(-1).flatMap((item) => before(item.from, item.at));
  const all = group.works.flatMap((work) => {
    if (work.asked?.kind === "direct")
      return of(work.bot).filter((item) => item.chat === work.id && item.sign === work.sign).slice(-1).map((item) => show(item, now));
    if (work.kind === "chat" && !work.by)
      return work.asked?.kind === "message" ? handed(work.bot, now) : [];
    const start = startOf(work), top = start ? null : work.root ?? null, bot = start?.from ?? top?.bot ?? work.bot, until = (start ?? work.by)?.at ?? work.at ?? now, own = before(bot, until, start?.work ?? top?.id ?? null);
    return own.length ? own : handed(bot, until);
  });
  if (!group.works.length)
    return [];
  const recent = group.members.flatMap((bot) => recentIn(of(bot), now)), told = [...new Map([...recent, ...all].map((item) => [item.id, item])).values()];
  return inOrder2(told, heard).sort((a, b) => a.at - b.at).slice(-MOST3);
};

// src/work/plans.ts
var KEEP_MS3 = 17000;
var REMEMBER = 100;
var NEVER = Date.UTC(9000, 0);
var kept3 = new Map;
var planOf = (raw) => raw.bot?.botId ? [{
  id: raw.id,
  bot: raw.bot.botId,
  name: raw.name ?? "",
  prompt: raw.prompt ?? "",
  enabled: raw.enabled !== false,
  checks: !!raw.precheck,
  next: raw.nextRunAt && raw.nextRunAt < NEVER ? raw.nextRunAt : 0
}] : [];
var readPlans = async (host, signal = null) => {
  const old = kept3.get(host), now = Date.now(), mark = signal?.turn ?? null;
  if (old && now - old.at < (mark !== null && mark === old.mark ? SAFE_MS : KEEP_MS3))
    return old.found;
  const [listed, ran] = await Promise.all([get(READS.plans(), host).catch((error) => isMissing(error) ? { automations: [] } : null), get(READS.runs(), host).catch(() => null)]);
  const plans = listed ? listed.automations.flatMap(planOf) : old?.found.plans ?? [], ids = new Set(plans.map((plan) => plan.id));
  const found = {
    ok: !!listed,
    plans,
    known: [...plans, ...(old?.found.known ?? []).filter((plan) => !ids.has(plan.id))].slice(0, REMEMBER),
    runs: (ran?.runs ?? []).flatMap((run) => run.chatSessionId && run.startedAt ? [{ plan: run.automationId, chat: run.chatSessionId, at: run.startedAt }] : [])
  };
  kept3 = put(kept3, host, { at: now, mark, found });
  return found;
};

// src/flow/told.ts
var LIMIT3 = 100;
var CHATS = 3;
var REST_MS = 6000;
var STALE_MS = 300000;
var CHECK_MS = 1e4;
var BUSY_MS2 = 15000;
var FORGET_MS = 24 * 3600000;
var PAGES2 = 300;
var TAIL_MS = 3600000;
var pages = new Map;
var store = (id, page, now) => {
  pages = new Map([...put(pages, id, page)].filter(([, item]) => now - item.checked < FORGET_MS).sort((a, b) => a[1].checked - b[1].checked).slice(-PAGES2));
  return page;
};
var tails = new Map;
var noteTail = (chat, { entries }, now = Date.now()) => {
  const last = entries.findLast((entry) => entry.role === "user" && entry.text)?.text;
  tails = new Map([...put(tails, chat, { sign: last ? `${last.length} ${last.slice(0, 80)}` : tails.get(chat)?.sign ?? "", at: now })].filter(([, item]) => now - item.at < TAIL_MS));
};
var movedAt = (chat) => String(chat.lastActivityAt ?? "");
var keyOf2 = (chat) => `${movedAt(chat)} ${tails.get(chat.id)?.sign ?? ""}`;
var busy = (chat, now) => now - (tails.get(chat.id)?.at ?? 0) < BUSY_MS2;
var pickChats = (chats, now) => chats.filter((chat) => !isMates(chat)).map((chat) => ({ chat, home: Number(!!chat.home), busy: Number(busy(chat, now)), at: timeOf(chat.lastActivityAt) ?? 0 })).sort((a, b) => b.home - a.home || b.busy - a.busy || b.at - a.at).slice(0, CHATS).map(({ chat }) => chat);
var readPage = async ({ bot, host, planned }, chat, now, read) => {
  const old = pages.get(chat.id), moved = keyOf2(chat);
  if (old?.moved === moved && now - old.read < STALE_MS)
    return void (now - old.checked < CHECK_MS || store(chat.id, { ...old, checked: now }, now));
  if (!planned.ok || old && now - old.read < REST_MS)
    return;
  try {
    const last = (old?.moved === moved ? old.read : old?.checked) ?? null, fresh = linesOf(await read(READS.chat(chat.id, LIMIT3), host), { bot, chat: chat.id, plans: planned.known, runs: planned.runs });
    store(chat.id, { read: now, checked: now, moved, marked: "", lines: joinLines(old?.lines ?? [], fresh, last, now) }, now);
  } catch (error) {
    console.error("봇이 들은 말을 읽지 못했습니다:", messageOf(error));
  }
};
var heardNow = ({ bot, letters }, now = Date.now()) => {
  const marked = `${letters.length} ${letters[0]?.id ?? ""}`, place = (item) => item.at ?? item.after ?? 0;
  return pickChats(bot.chats, now).flatMap((chat) => {
    const page = pages.get(chat.id);
    if (!page)
      return [];
    const lines = page.marked === marked ? page.lines : store(chat.id, { ...page, marked, lines: markLines(page.lines, letters) }, now).lines;
    return heardIn(lines, bot.id, chat.id);
  }).sort((a, b) => place(a) - place(b));
};
var refresh2 = ({ bot, planned }, now, read) => Promise.all(pickChats(bot.chats, now).map((chat) => once(`heard ${chat.id}`, () => readPage({ bot: bot.id, host: bot.host, planned }, chat, now, read))));
var readHeard = async (from, now = Date.now(), read = get) => {
  await refresh2(from, now, read);
  return heardNow(from, now);
};
var keepHeard = async ({ id, name, host }, read = get) => {
  const [{ chats }, planned] = await Promise.all([read(READS.chats({ id, name }), host), readPlans(host)]);
  await refresh2({ bot: { id, host, chats: chats.filter((chat) => !chat.closed) }, planned }, Date.now(), read);
};

// src/flow/keep.ts
var EVERY_MS2 = 600000;
var SOON_MS3 = 5000;
var keepTeams = (orca) => {
  let timer;
  const failed = (error) => console.error("봇이 들은 말을 읽지 못했습니다:", messageOf(error));
  const look = async () => {
    const teams = (await savedGroups(orca)).filter((bots) => bots.length > 1);
    await pool(await withRoster(teams.flat()), 2, (bot) => reach(bot.host, () => keepHeard(bot), () => knock(bot.host)).catch(failed));
  };
  const plan = (ms) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      look().catch(failed).finally(() => plan(EVERY_MS2));
    }, ms);
  };
  orca.storage.onDidChange(({ key }) => {
    if (key === "groups")
      plan(SOON_MS3);
  });
  plan(SOON_MS3);
};

// src/util/day.ts
var dayOf = (now) => new Date(now).setHours(0, 0, 0, 0);

// src/work/ended.ts
var PAGES3 = 5;
var SAFE_MS2 = 600000;
var UNSURE_MS = 60000;
var AGAIN_MS5 = 20000;
var kept4 = new Map;
var readPages = async (who, day, ask, pages = PAGES3, cursor) => {
  const { items, nextCursor } = await ask(READS.closed(who, cursor), who.host), last = items.at(-1);
  const found = itemsOf(items).flatMap(({ id, state, title, at, note }) => state === "done" && at !== null && at >= day ? [{ id, bot: who.id, title, at, note }] : []);
  if (!nextCursor || pages <= 1 || (last?.updatedAt ?? last?.closedAt ?? 0) < day)
    return found;
  return [...found, ...await readPages(who, day, ask, pages - 1, nextCursor)];
};
var endedNow = (id, now = Date.now()) => {
  const old = kept4.get(id);
  return old?.day === dayOf(now) ? old.items : [];
};
var readEnded = async (who, done, now = Date.now(), ask = get) => {
  const day = dayOf(now), old = kept4.get(who.id), seen = endedNow(who.id, now);
  if (done === 0)
    return [];
  if (old?.day === day && old.done === done && now < old.due)
    return seen;
  return once(`ended ${who.id}`, async () => {
    const found = await readPages(who, day, ask).catch((error) => {
      const never = isMissing(error) || isClosed(error);
      if (!never)
        console.error("오늘 끝난 일을 읽지 못했습니다:", messageOf(error));
      return { due: now + (never ? SAFE_MS2 : AGAIN_MS5) };
    });
    const next = "due" in found ? { due: found.due, items: seen } : { due: now + (done === null ? UNSURE_MS : SAFE_MS2), items: found };
    kept4 = put(kept4, who.id, { day, done, ...next });
    return next.items;
  });
};

// src/flow/chain.ts
var FAR2 = 12 * 3600000;
var chatOf = ({ chats }, title) => {
  const [chat, other] = title ? chats.filter((item) => item.title === title) : [];
  return chat && !other && !chat.home ? chat.id : null;
};
var isOn = ({ asked }, pass) => asked?.kind === "message" && asked.text.startsWith(pass.title.replace(/…$/, ""));
var isOwn = ({ asked }) => asked?.kind === "direct" || asked?.kind === "schedule";
var chainOf = ({ bots, work, linked: { byJob, taskOf }, named = () => null }) => {
  const lists = new Map(bots.map((bot) => [bot.id, bot])), chats = new Map(bots.flatMap(({ id, host, chats }) => chats.map((chat) => [chat.id, { bot: id, host, title: mask(chat.title), home: !!chat.home }])));
  const talks = new Map(work.flatMap((item) => item.kind === "chat" ? [[item.id, item]] : []));
  const onNow = (talk) => {
    const pass = isOwn(talk) ? null : taskOf(talk.id, { hint: talk.handed ?? null });
    return pass && (!talk.home || isOn(talk, pass)) ? pass : null;
  };
  const climb = (id, until, seen) => {
    const chat = id ? chats.get(id) : undefined;
    if (!id || !chat || chat.home || seen.includes(id))
      return null;
    const talk = talks.get(id), found = talk ? onNow(talk) : taskOf(id, { until }), by = found && until - found.at < FAR2 ? found : null;
    const title = by?.title ?? chat.title, about = named(chat.host, title)?.id ?? null, higher = climb(by?.work, by?.at ?? 0, [...seen, id]);
    return higher ? { ...higher, about: about ?? higher.about } : { root: { id, bot: chat.bot, title, by }, about };
  };
  const joined = (by, titles, host, found) => ({ by, root: found?.root ?? null, about: titles.flatMap((title) => named(host, title)?.id ?? [])[0] ?? found?.about ?? null });
  return {
    of: (item) => {
      const by = item.kind === "chat" ? onNow(item) : byJob(item.id), list = lists.get(item.bot), chat = item.kind === "job" && list ? chatOf(list, item.source) : null;
      return joined(by, [...by ? [by.title] : [], ...item.kind === "job" ? [item.title] : []], item.host, climb(chat, item.at ?? Date.now(), [item.id]) ?? climb(by?.work, by?.at ?? 0, [item.id]));
    },
    above: ({ id, by, title }, host) => joined(by, [...by ? [by.title] : [], title], host, climb(by?.work, by?.at ?? 0, [id]))
  };
};

// src/mail/origin.ts
var WINDOW = 45 * 60000;
var LATE = 60000;
var ENOUGH = 2.4;
var plain2 = (text) => text.normalize("NFC").toLowerCase();
var DENSE = String.raw`[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー\p{Script=Thai}]`;
var WORD = new RegExp(String.raw`[\p{Script=Latin}\p{Nd}]{2,}|[가-힣]{2,}|${DENSE}{2,}|(?:(?![\p{Script=Latin}\p{Script=Hangul}]|${DENSE})[\p{L}\p{M}]){2,}`, "gu");
var PACKED = new RegExp(`^${DENSE}`, "u");
var pairs = (word) => {
  const all = [...word];
  return all.slice(1).map((letter, i) => `${all[i]}${letter}`).filter((pair) => !/^\p{Script=Hiragana}+$/u.test(pair));
};
var wordsOf = (text) => [...new Set((plain2(text).match(WORD) ?? []).flatMap((word) => PACKED.test(word) ? pairs(word) : [word]))];
var stem = (word) => /[가-힣]/.test(word) && word.length > 2 ? word.slice(0, -1) : word;
var shared2 = (stems, text) => stems.length ? stems.filter((word) => text.includes(word)).length / stems.length : 0;
var TITLED = /^\s*(?:봇|팀|님|bot|team)?(?:의|이|가)?\s*(?:요청|부탁|전달|인계|지시|결정|승인|검토|질문|답변|답|보고|메시지|request|asks?|handoff|decision|approval|review|message|question|reply|report)?\s*[:：]/i;
var runsOn = (name, title) => /[\p{Script=Latin}\p{Nd}]$/u.test(name) && /^[\p{Script=Latin}\p{Nd}]/u.test(title.slice(name.length));
var calledIn = (title, bots, aliases) => bots.flatMap((bot) => {
  const name = (aliases.get(bot) ?? [bot]).find((item) => title.startsWith(item) && !runsOn(item, title));
  return name ? [{ bot, sure: TITLED.test(title.slice(name.length)) }] : [];
})[0];
var scoreOf = (job, stems, called, item) => {
  const named = called?.bot === item.from;
  if (called?.sure && !named)
    return 0;
  const words = 3 * shared2(stems, plain2(item.title)) + 1.5 * shared2(stems, plain2(item.body ?? ""));
  return words < 0.6 && !named ? 0 : words + (1 - Math.abs(job.at - item.at) / WINDOW) + (item.kind === "handoff" ? 1 : 0) + (named ? 1.5 : 0);
};
var originsOf = (jobs, messages, aliases = new Map) => {
  const senders = [...new Set(messages.map((item) => item.from))], byTo = Map.groupBy(messages, (item) => item.to);
  const pairs = jobs.flatMap((job) => job.at ? [{ ...job, at: job.at }] : []).flatMap((job) => {
    const stems = wordsOf(job.title).map(stem), called = calledIn(job.title, senders.filter((bot) => bot !== job.bot), aliases);
    return (byTo.get(job.bot) ?? []).filter((item) => item.from !== job.bot && item.at <= job.at + LATE && item.at > job.at - WINDOW).map((item) => ({ job, item, score: scoreOf(job, stems, called, item) }));
  }).filter(({ score }) => score >= ENOUGH).sort((a, b) => b.score - a.score);
  const used = new Set;
  return pairs.reduce((out, { job, item, score }) => {
    if (out.has(job.id) || used.has(item.id))
      return out;
    used.add(item.id);
    return new Map([...out, [job.id, item]]);
  }, new Map);
};

// src/mail/handoffs.ts
var HOUR = 3600000;
var KINDS = { question: "question", decision_gate: "question", handoff: "handoff", escalation: "trouble", worker_done: "done" };
var kindOf = (message) => /^\s*Re:/i.test(message.subject ?? "") ? "answer" : KINDS[message.type] ?? "news";
var letterOf = (message) => {
  const limited = limitNotice(message.subject, message.body);
  return { id: message.id, from: message.from_handle, to: message.to_handle, run: message.run_id ?? null, kind: kindOf(message), at: Date.parse(message.created_at), ...message.thread_id ? { thread: message.thread_id } : {}, ...limited === null ? { title: subject(message.subject), body: message.body ?? null } : { title: limited, body: null, limited: true } };
};
var SESSION2 = "orca_session_id:";
var chatIn2 = (handle) => handle.startsWith(SESSION2) ? handle.slice(SESSION2.length) : null;
var resolver = (messages, jobs, sessionBot) => {
  const byDispatch = new Map(jobs.flatMap((job) => job.dispatch ? [[job.dispatch, job]] : []));
  const runs = new Map(jobs.flatMap((job) => job.run ? [[job.run, job.bot]] : []));
  for (const message of messages) {
    const job = message.run ? byDispatch.get(message.to.replace(/^dispatch:/, "")) : undefined;
    if (message.run && job)
      runs.set(message.run, job.bot);
  }
  return (handle, run) => {
    const [kind, id = ""] = handle.split(":"), job = kind === "dispatch" ? byDispatch.get(id) : undefined;
    if (kind === "orca_session_id")
      return { bot: sessionBot.get(id) ?? null, job: null };
    if (job)
      return { bot: job.bot, job: job.id };
    return { bot: runs.get(kind === "run" ? id : run ?? "") ?? null, job: null };
  };
};
var newestPer = (items, keyOf) => [...new Map(items.map((item) => [keyOf(item), item])).values()];
var aliasesOf = (bots) => {
  const heads = bots.map((bot) => bot.name.split(" ")[0] ?? "");
  return new Map(bots.map(({ id, name }, i) => [id, name.includes(" ") && heads.filter((head) => head === heads[i]).length > 1 ? [name, name.slice((heads[i] ?? "").length + 1)] : [name]]));
};
var shown2 = new WeakMap;
var show2 = (item) => {
  const old = shown2.get(item);
  if (old)
    return old;
  const { thread: _thread, ...rest } = item, made = { ...rest, body: bodyOf(item.body) };
  shown2.set(item, made);
  return made;
};
var REPLY = new Set(["answer", "done"]);
var TASK2 = new Set(["handoff", "question"]);
var alike = (a, b) => {
  const [short = "", long = ""] = [a, b].map((text) => text.replace(/…$/, "").trimEnd()).toSorted((x, y) => x.length - y.length);
  return long.startsWith(short);
};
var newest = (items) => items.reduce((a, b) => a && a.at >= b.at ? a : b, null);
var handoffs = ({ messages, jobs, sessionBot, aliases, now }) => {
  const resolve = resolver(messages, jobs, sessionBot);
  const all = messages.flatMap((message) => {
    const from = resolve(message.from, message.run), to = resolve(message.to, message.run);
    return from.bot && to.bot && message.title && !message.limited ? [{ ...message, from: from.bot, to: to.bot, job: to.job, work: from.job ?? chatIn2(message.from) }] : [];
  }).sort((a, b) => a.at - b.at);
  const origins = originsOf(jobs, all, aliases), started = new Set([...origins.values()].map((item) => item.id));
  const between = newestPer(all.filter((item) => !started.has(item.id) && item.from !== item.to && now - item.at < HOUR), (item) => `${[item.from, item.to].sort().join()} ${item.title}`);
  const got = new Map([...Map.groupBy(all.filter((item) => item.job && !started.has(item.id)), (item) => item.job)].map(([job, items]) => [job, newestPer(items, (item) => item.title).sort((a, b) => a.at - b.at).slice(-2)]));
  const tasks = messages.filter((item) => TASK2.has(item.kind) && item.title && !item.limited && chatIn2(item.from)), sent = new Map(tasks.map((item) => [item.id, item])), answerer = new Map(messages.flatMap((item) => {
    const chat = chatIn2(item.from), task = item.thread ? sent.get(item.thread) : undefined;
    return chat && task && item.from !== task.from ? [[task.id, chat]] : [];
  }));
  const taker = (item) => chatIn2(item.to) ?? answerer.get(item.id) ?? null, taken = Map.groupBy(tasks, taker), given = Map.groupBy(tasks, (item) => chatIn2(item.from));
  const passes = new Map;
  const passOf = (item, from, to) => {
    const key = `${item.id} ${to}`, old = passes.get(key), made = old ?? { ...item, from, to, job: null, work: chatIn2(item.from) };
    if (!old)
      passes.set(key, made);
    return made;
  };
  return {
    between: (group, active, shown = new Set) => active.flatMap((bot) => between.filter((item) => item.to === bot && !shown.has(item.id) && group.includes(item.from)).sort((a, b) => a.at - b.at).slice(-2)).sort((a, b) => a.at - b.at).slice(-6).map(show2),
    byJob: (id) => {
      const found = origins.get(id);
      return found ? show2(found) : null;
    },
    toJob: (id) => (got.get(id) ?? []).map(show2),
    byChat: (id) => {
      const own = sessionBot.get(id), address = `${SESSION2}${id}`, sender = (item) => resolve(item.from, item.run).bot;
      const last = own ? newest(messages.filter((item) => item.to === address && item.title && !item.limited && !REPLY.has(item.kind) && (chatIn2(item.from) || sender(item)) && sender(item) !== own)) : null, from = last && sender(last);
      return own && last && from ? { pass: show2(passOf(last, from, own)), answered: messages.some((item) => item.from === address && item.to === last.from && item.at > last.at) } : null;
    },
    taskOf: (id, { hint = null, until = Infinity } = {}) => {
      const own = sessionBot.get(id), noted = hint ? newest((given.get(hint.chat) ?? []).filter((item) => (taker(item) ?? id) === id && alike(item.title, hint.title))) : null;
      const mine = given.get(id) ?? [], back = (item) => mine.some((other) => other.at < item.at && taker(other) === chatIn2(item.from));
      const last = noted ?? newest((taken.get(id) ?? []).filter((item) => item.at <= until && item.from !== `${SESSION2}${id}` && !back(item))), from = last && resolve(last.from, last.run).bot;
      return own && last && from ? show2(passOf(last, from, own)) : null;
    }
  };
};

// src/mail/box.ts
var HOUR2 = 3600000;
var KEEP3 = 3000;
var FIRST = 300;
var NEW = [6, 100];
var BACK = [1000, KEEP3];
var REST_MS2 = 600000;
var FIRST_REST_MS = 60000;
var boxes = new Map;
var filling = new Set;
var resting = new Map;
var BUSY_MS3 = 9000;
var checked = new Map;
var rests = (host, now) => (resting.get(host) ?? 0) > now;
var store2 = (host, letters, { whole, gap = null }) => {
  boxes = put(boxes, host, { letters, ids: new Set(letters.map((letter) => letter.id)), whole, gap, clock: offsetOf(host) });
  return letters;
};
var receive = async (host, limit, read) => {
  const { messages } = await read(READS.inbox(limit), host);
  return { found: messages.flatMap((item) => item ? [letterOf(item)] : []), last: messages.length < limit };
};
var receiveMany = (host, limit, read, now, rest) => receive(host, limit, read).catch((error) => {
  resting = put(resting, host, now + rest);
  throw error;
});
var merge2 = (old, found) => [...found.filter((letter) => !old.ids.has(letter.id)), ...old.letters].sort((a, b) => b.at - a.at).slice(0, KEEP3);
var readMail = async (host, read = get, signal = null, now = Date.now()) => {
  const old = checked.get(host);
  if (boxes.has(host) && signal && old && (still(old, signal, now) || old.turn === signal.turn && now - old.at < BUSY_MS3))
    return mailOf(host);
  const letters = await update(host, read, now);
  if (signal)
    checked = put(checked, host, { at: now, mark: signal.rev, turn: signal.turn });
  return letters;
};
var update = async (host, read, now) => {
  const box = boxes.get(host);
  if (!box || box.clock !== offsetOf(host)) {
    if (rests(host, now))
      return mailOf(host);
    const { found, last } = await receiveMany(host, FIRST, read, now, FIRST_REST_MS);
    return store2(host, found, { whole: last });
  }
  let latest = [];
  for (const limit of NEW) {
    const { found, last } = await receive(host, limit, read), old = boxes.get(host) ?? box;
    if (found.every((letter) => old.ids.has(letter.id)))
      return old.letters;
    if (last || found.some((letter) => old.ids.has(letter.id)))
      return store2(host, merge2(old, found), old);
    latest = found;
  }
  const old = boxes.get(host) ?? box, near = old.letters[0]?.id ?? null;
  return store2(host, merge2(old, latest), { whole: old.whole && !!near, gap: old.gap ?? near });
};
var reachBack = async (host, since, read = get, now = Date.now()) => {
  const box = boxes.get(host), oldest = box?.letters.at(-1)?.at ?? 0;
  if (!box || filling.has(host))
    return;
  if (!box.gap && (oldest <= since || box.whole)) {
    const past = box.letters.findIndex((letter) => letter.at <= since - HOUR2), needed = past < 0 ? box.letters : box.letters.slice(0, Math.max(FIRST, past + 1));
    if (box.letters.length - needed.length > FIRST)
      store2(host, needed, { whole: false });
    return;
  }
  if (rests(host, now))
    return;
  filling = add(filling, host);
  try {
    for (const limit of box.gap ? BACK : [BACK.find((size) => size > box.letters.length) ?? KEEP3]) {
      const { found, last } = await receiveMany(host, limit, read, now, REST_MS2), old = boxes.get(host) ?? box, end = last || limit === KEEP3;
      const gap = old.gap && !end && !found.some((letter) => letter.id === old.gap) ? old.gap : null;
      store2(host, merge2(old, found), { whole: end || old.whole, gap });
      if (!gap)
        return;
    }
  } finally {
    filling = without(filling, host);
  }
};
var mailOf = (host) => boxes.get(host)?.letters ?? [];

// src/work/live.ts
var NAMES = {
  command: "bash shell localshell powershell terminal execute execcommand shellcommand executecommand executecode runcommand runshellcommand runterminalcmd runterminalcommand",
  edit: "edit write diff patch replace multiedit notebookedit editfile writefile createfile applypatch strreplace strreplaceeditor searchreplace create delete move writetofile replacefilecontent multireplacefilecontent",
  read: "read view grep glob ls list find search readfile readmanyfiles viewimage listdir listdirectory grepsearch filesearch codebasesearch searchfilecontent viewfile findbyname searchfiles readmediafile",
  delegate: "task agent spawnagent spawnsubagent delegatetask",
  web: "websearch webfetch googlewebsearch fetch fetchurl fetchcontent searchweb readurlcontent openpage",
  think: "think"
};
var TOOLS = new Map(Object.entries(NAMES).flatMap(([kind, names]) => names.split(" ").map((name) => [name, kind])));
var readable = (items, lang, textOf) => {
  const said = items.filter((item) => textOf(item)?.trim()), ours = lang === "ko" ? said.filter((item) => korean(textOf(item))) : [];
  return ours.length ? ours : said;
};
var toolKind = (name) => TOOLS.get((name ?? "").toLowerCase().replace(/[^a-z]/g, "")) ?? "tool";
var talks = (message) => message?.role === "assistant" && message.blocks.every((block) => block.type === "text");
var openTool = (messages) => {
  const last = messages.at(-1), running = last?.blocks.find((block) => block.type === "tool-call" && block.state === "running");
  if (!last || running || talks(last))
    return running && { name: running.name, input: running.input, at: last?.timestamp ?? null };
  const from = messages.findLastIndex((message) => message.blocks.some((block) => block.type === "tool-call")), called = messages[from], after = messages.slice(from + 1);
  if (!called || after.some((message) => message.role !== "tool" && message.blocks.some((block) => block.type === "text")))
    return;
  const done = [...called.blocks, ...after.flatMap((message) => message.blocks)].filter((block) => block.type === "tool-result");
  const open = called.blocks.findLast(({ type, state, callId }) => type === "tool-call" && !state && !done.some((result) => !callId || !result.callId || result.callId === callId));
  return open && { name: open.name, input: open.input, at: called.timestamp ?? null };
};
var behind = (messages) => messages.some((message) => message.blocks.some((block) => block.type === "background-task" && block.state === "working"));
var unsure = ({ projection, transcript }) => !projection?.stage.backgroundWait && talks(transcript?.messages.at(-1)) && !behind(transcript?.messages ?? []);
var waitedFor = (held, lang) => mask(readable(held.commands ?? [], lang, (name) => name)[0], 60);
var HUMAN = new Set(["waiting", "blocked"]);
var needsHuman = (state) => HUMAN.has(state ?? "");
var ASKING = new Set(["input", "approval"]);
var doingOf = ({ stage, liveness, attention }, messages, lang) => {
  const last = messages.at(-1), { activity, backgroundWait: held } = stage, since = last?.completedAt ?? last?.timestamp ?? null;
  if (liveness?.verdict === "exited")
    return { kind: "gone", since };
  if (attention?.categories?.some((item) => ASKING.has(item)))
    return { kind: "asks", since };
  if (needsHuman(activity))
    return { kind: "blocked", since };
  const rests = !!activity && activity !== "working" && activity !== "unknown";
  if (!last)
    return rests ? { kind: "wait", since } : activity === "working" ? { kind: "busy", since } : null;
  const stop = last.blocks.find(({ failure }) => failure?.kind === "usageLimitReached")?.failure, resets = stop?.usageLimit?.resetsAt;
  if (stop)
    return { kind: "limit", since, ...resets ? { limit: { at: resets, auto: false } } : {} };
  if (rests)
    return { kind: "wait", since };
  const tool = openTool(messages);
  if (tool)
    return { kind: toolKind(tool.name), since: tool.at, note: mask(tool.input?.description, 60) };
  if (held)
    return { kind: "background", since: held.since ?? since, note: waitedFor(held, lang) };
  return { kind: talks(last) && behind(messages) ? "background" : "think", since };
};
var settled2 = (doing, { limit, lifted, busy, at }, now) => {
  if (limit && doing?.kind !== "gone")
    return { kind: "limit", since: doing?.since ?? at, limit };
  if (doing?.kind !== "limit")
    return doing;
  if (busy)
    return { kind: "think", since: at };
  return lifted || doing.limit && doing.limit.at <= now ? { kind: "wait", since: doing.since } : doing;
};
var liveOf = ({ projection, transcript }, startedAt = 0, lang = "ko", earlier = []) => {
  const messages = transcript?.messages ?? [];
  const by = (role) => messages.filter((message) => message.role === role).flatMap((message) => message.blocks.filter((block) => block.type === "text" && block.text?.trim()).map((block) => ({ text: spoken(block.text), at: message.timestamp ?? null })));
  const words = by("assistant"), heard = words.length || earlier.some(Boolean) ? words : by("reasoning");
  const from = heard.find((item) => item.at)?.at;
  const said = readable([...earlier.filter((item) => item !== null).filter((item) => item.at && (from == null || item.at < from)), ...heard], lang, (item) => item.text).filter((item) => !item.at || item.at >= (startedAt ?? 0)).filter((item, i, all) => item.text && item.text !== all[i - 1]?.text);
  return { run: projection.runId ?? null, doing: doingOf(projection, messages, lang), now: said.at(-1) ?? null, before: said.at(-2) ?? null };
};
var askedIn = ({ entries }) => entries.filter((entry) => entry.role === "user").map((entry) => entry.text).reverse();
var liveChat = ({ entries }, updatedAt, lang = "ko") => {
  const asked = entries.findLastIndex((entry) => entry.role === "user");
  const said = readable(entries.slice(asked + 1).filter((entry) => entry.role === "assistant"), lang, (entry) => entry.text).at(-1);
  const last = entries.at(-1), tool = (last?.kind === "tool" ? [last] : last?.tools ?? []).find((item) => item.state === "running");
  return { run: null, doing: { kind: tool ? toolKind(tool.name) : last ? "think" : "busy", since: updatedAt ?? null }, now: said ? { text: spoken(said.text), at: null } : null, before: null };
};

// src/work/helpers.ts
var helpersOf = (signal, key) => (signal?.kids(key) ?? []).map(({ id, state, description, name, agentType, operation, firstObservedAt }) => ({
  id,
  title: mask([description, name, agentType].find((text) => text?.trim())),
  doing: needsHuman(state) ? "blocked" : operation?.toolName ? toolKind(operation.toolName) : null,
  since: firstObservedAt ?? null
}));
var HELD = new Set(["wait", "background"]);
var waitingOn = (doing, helpers, behind) => {
  if (!doing)
    return null;
  if (doing.kind === "think" && behind)
    return { ...doing, kind: helpers.length ? "delegate" : "background" };
  return helpers.length && HELD.has(doing.kind) && !doing.note ? { ...doing, kind: "delegate" } : doing;
};

// src/work/chats.ts
var watches = new Map;
var watchOf = (host) => {
  const old = watches.get(host);
  if (old)
    return old;
  const made = watcher();
  watches = put(watches, host, made);
  return made;
};
var KEEP_MS4 = 120000;
var talks2 = new Map;
var readTalk = async (chat, host, mark, ask) => {
  const old = talks2.get(chat), now = Date.now();
  if (old && quiet(old, mark, now))
    return old.read;
  const read = await ask(READS.chat(chat), host).catch(() => null);
  if (read)
    talks2 = only(put(talks2, chat, { at: now, mark: mark?.rev ?? null, read }), ({ at }) => now - at < KEEP_MS4);
  return read;
};
var readChat = async ({ bot, chat, session }, { known, runs }, lang, seen = () => {}, signal = null, ask = get) => {
  const read = await readTalk(chat.id, bot.host, signal?.of(chat.id) ?? null, ask);
  if (read)
    seen(chat.id, read);
  const watch = watchOf(bot.host), where = { plans: known, runs, bot: bot.id, chat: chat.id };
  const heard = askedOf({ ...where, texts: read ? askedIn(read) : [] }) ?? watch.recall(chat.id, askedOf({ ...where, texts: [chat.lastAsked] }));
  const asked = heard?.kind === "direct" && !heard.mine && isMates(chat) ? { ...heard, kind: "message" } : heard;
  const at = asked && ["schedule", "direct"].includes(asked.kind) ? asked.at ?? watch.startOf({ bot: bot.id, chat: chat.id, asked }, Date.now()) : null;
  const title = asked && (chat.home || asked.kind === "schedule") ? asked.title : chat.home ? "" : mask(chat.title);
  const moved = signal?.at(chat.id) ?? session.updatedAt ?? null;
  const live = liveChat(read ?? { entries: [] }, moved, lang);
  const sure = asked && (!asked.long || at !== null);
  const helpers = helpersOf(signal, chat.id), doing = needsHuman(session.state) ? { kind: "blocked", since: moved } : waitingOn(live.doing, helpers, !!signal?.behind(chat.id));
  return { ...live, doing, helpers, id: chat.id, bot: bot.id, host: bot.host, kind: "chat", title, home: !!chat.home, agent: session.agent ?? "", where: "", state: "working", at, dispatch: null, sign: sure ? asked.sign ?? null : null, handed: watch.task(chat.id, handedIn([...read ? askedIn(read) : [], chat.lastAsked])), asked: sure ? { kind: asked.kind, text: asked.text, body: moreOf(asked), ...asked.pictures ? { pictures: asked.pictures } : {}, ...asked.reply ? { reply: true } : {} } : null };
};

// src/orca/room.ts
var USAGE = object({ status: literal("ok"), rateLimits: catchall(object({ updatedAt: number2() }), unknown()) });
var WINDOW2 = object({ usedPercent: number2(), resetsAt: nullish2(number2()) });
var SAME_MS = 300000;
var roomIn = (value, { at }, since) => {
  const { data } = USAGE.safeParse(value);
  if (!data || data.rateLimits.updatedAt < (since ?? 0))
    return false;
  const windows = Object.values(data.rateLimits).flatMap((item) => WINDOW2.safeParse(item).data ?? []);
  return windows.length > 0 && windows.every(({ usedPercent, resetsAt }) => usedPercent < 100 && Math.abs((resetsAt ?? 0) - at) > SAME_MS);
};
var AGAIN_MS6 = 60000;
var KEPT2 = 50;
var rooms = new Map;
var roomNow = ({ host, session, limit, since }, now, ask = call) => {
  const key = `${host} ${limit.at}`, old = rooms.get(key);
  if (session && /^[\w-]+$/.test(session) && !(old && now - old.at < AGAIN_MS6)) {
    once(`room ${key}`, async () => {
      const open = await ask("agentSession.accountUsage", { sessionId: session }, host).then((value) => roomIn(shifted(value, offsetOf(host)), limit, since), () => false);
      rooms = tail(put(rooms, key, { at: now, open }), KEPT2);
    });
  }
  return !!old?.open;
};

// src/work/jobs.ts
var LONG2 = 24;
var SHORT2 = 8;
var RECENT_MS = 1e4;
var KEEP_MS5 = 120000;
var outputs = new Map;
var keep = (id, output) => {
  outputs = put(outputs, id, output);
  return output.live;
};
var readOutput = async (id, dispatch, { host, at }, lang, signal, read) => {
  const mark = signal && signal.of(await workerOf(dispatch, host, read)), kept = outputs.get(id), now = Date.now();
  if (kept?.lang === lang && quiet(kept, mark, now))
    return keep(id, { ...kept, seen: now });
  const old = kept?.lang === lang && now - kept.seen < RECENT_MS ? kept.live : null;
  const whole = async () => liveOf(await read(READS.output(dispatch, LONG2), host), at, lang);
  const joined = async (before) => {
    const latest = await read(READS.output(dispatch, SHORT2), host), live = liveOf(latest, at, lang, [before.before, before.now]);
    if (!unsure(latest))
      return live;
    return live.doing?.since === before.doing?.since ? { ...live, doing: before.doing } : whole();
  };
  return keep(id, { at: now, seen: now, mark: mark?.rev ?? null, lang, live: await (old ? joined(old) : whole()) });
};
var forgetOutputs = (now = Date.now()) => {
  outputs = only(outputs, ({ seen }) => now - seen < KEEP_MS5);
};
var STILL = { run: null, doing: null, now: null, before: null };
var readJob = async (job, lang, signal = null, { read = get, room = roomNow } = {}) => {
  if (job.state === "unverifiable")
    return { ...job, ...STILL, kind: "job" };
  const { dispatch, host } = job, live = (dispatch && job.state !== "waiting" ? await readOutput(job.id, dispatch, job, lang, signal, read).catch(() => null) : null) ?? STILL;
  const key = signal && dispatch ? await workerOf(dispatch, host, read) : null, now = Date.now();
  const helpers = helpersOf(signal, key), doing = waitingOn(settled2(live.doing, { limit: signal?.limit(key, now) ?? null, lifted: !!signal?.lifted(key, now), busy: !!signal?.busy(key), at: signal?.at(key) ?? null }, now), helpers, !!signal?.behind(key)), limit = doing?.kind === "limit" ? doing.limit : null;
  return { ...job, ...live, doing: doing && limit && room({ host, session: key, limit, since: doing.since }, now) ? { ...doing, limit: { ...limit, open: true } } : doing, helpers, kind: "job" };
};

// src/work/sessions.ts
var NAMES_MS = 20000;
var BEAT_MS = 12000;
var named2 = new Map;
var latest = new Map;
var readSessions = async (host, now = Date.now(), read = get, signal = null) => {
  const old = latest.get(host);
  if (old && signal && old.turn === signal.turn && now - old.at < BEAT_MS)
    return old.found;
  const found = await receive2(host, now, read, signal);
  latest = signal ? put(latest, host, { at: now, turn: signal.turn, found }) : drop(latest, host);
  return found;
};
var whole = new Set;
var pick2 = async (host, read) => {
  try {
    const [working, ...held] = await Promise.all([read(READS.working(), host), read(READS.asking("waiting"), host), read(READS.asking("blocked"), host)]);
    return { agents: working.agents, asking: held.flatMap((item) => item.agents), truncated: [working, ...held].some((item) => item.truncated) };
  } catch (error) {
    if (isAway(error))
      throw error;
    whole = add(whole, host);
    console.error("상태로 골라 받지 못해 세션을 모두 받습니다:", messageOf(error));
    return null;
  }
};
var receive2 = async (host, now, read, signal) => {
  const old = named2.get(host);
  if (old && !whole.has(host) && now - old.at < (signal ? SAFE_MS : NAMES_MS)) {
    const picked = await pick2(host, read), known = new Set(old.names.map(({ id }) => id));
    if (picked && (now - old.at < NAMES_MS || [...picked.agents, ...picked.asking].every((agent) => known.has(agent.orcaSessionId))))
      return { working: picked.agents, asking: picked.asking, names: old.names, truncated: picked.truncated || old.truncated };
  }
  const { agents, truncated } = await read(READS.sessions(), host), names = agents.map(({ orcaSessionId, title, worktreeId }) => ({ id: orcaSessionId, title, where: worktreeId }));
  named2 = put(named2, host, { at: now, names, truncated: !!truncated });
  return { working: agents.filter((agent) => agent.state === "working"), asking: agents.filter((agent) => needsHuman(agent.state)), names, truncated: !!truncated };
};

// src/flow/limits.ts
var limitsOf = (bots, signal, now, room = roomNow) => new Map(bots.map(({ id, host, chats }) => {
  const found = chats.flatMap((chat) => {
    const limit = signal?.limit(chat.id, now), since = signal?.at(chat.id) ?? null;
    return limit ? [{ ...limit, since, ...room({ host, session: chat.id, limit, since }, now) ? { open: true } : {} }] : [];
  });
  return [id, found.sort((a, b) => Number(!!b.open) - Number(!!a.open) || a.at - b.at)[0] ?? null];
}));

// src/flow/outside.ts
var NOBODY = { bots: [], work: [], past: [], limits: new Map, links: new Map };
var FAR3 = 12 * 3600000;
var LATE2 = 60000;
var SESSION3 = "orca_session_id:";
var sentOut = ({ letters, jobs, sessionBot, picked, now }) => {
  const resolve = resolver(letters, jobs, new Map(sessionBot)), mine = ({ bot }) => !!bot && picked.has(bot);
  const out = letters.filter((item) => now - item.at < FAR3 && item.to.startsWith(SESSION3) && !mine(resolve(item.to, null)) && mine(resolve(item.from, item.run)));
  return new Map(out.toSorted((a, b) => b.at - a.at).map((item) => [item.to.slice(SESSION3.length), item.at]));
};
var owners = new Map;
var ownersOf = async (host, chats, { working, asking, names }, all, read) => {
  const where = new Map([...names.map(({ id, where }) => [id, where]), ...[...working, ...asking].map((agent) => [agent.orcaSessionId, agent.worktreeId])]), fresh = chats.filter((chat) => !owners.has(chat) && where.get(chat));
  if (fresh.length) {
    const { worktrees } = await read(READS.spaces(), host), homes = new Map(worktrees.flatMap(({ worktreeId, bot, botHome }) => bot && botHome ? [[worktreeId, bot]] : [])), byName = new Map(all.filter((bot) => bot.host === host).map((bot) => [bot.name, bot.id]));
    owners = tail(fresh.reduce((map, chat) => put(map, chat, byName.get(homes.get(where.get(chat) ?? "") ?? "") ?? null), owners), 500);
  }
  return new Map(chats.flatMap((chat) => {
    const bot = owners.get(chat);
    return bot ? [[chat, bot]] : [];
  }));
};
var readOutside = async ({ host, all, sessions, planned, lang, signal, ...sent }, read = get) => {
  const since = sentOut(sent);
  if (!since.size)
    return NOBODY;
  try {
    const owned = await ownersOf(host, [...since.keys()], sessions, all, read), ids = new Set(owned.values()), byId = new Map([...sessions.working, ...sessions.asking].map((agent) => [agent.orcaSessionId, agent]));
    const bots = await pool(all.filter((bot) => ids.has(bot.id) && !sent.picked.has(bot.id)), 4, (bot) => readBot(bot, signal)), first = (bot) => Math.min(...bot.chats.map((chat) => since.get(chat.id) ?? Infinity));
    const talks = bots.flatMap((bot) => bot.chats.flatMap((chat) => {
      const session = since.has(chat.id) && byId.get(chat.id);
      return session ? [{ bot, chat, session }] : [];
    })), jobs = bots.flatMap((bot) => bot.jobs.filter((job) => !ended(job) && (job.at ?? 0) >= first(bot) - LATE2));
    const [chats, works] = await Promise.all([pool(talks, 4, (talk) => readChat(talk, planned, lang, undefined, signal)), pool(jobs, 4, (job) => readJob(job, lang, signal))]);
    return {
      bots,
      work: [...works, ...chats],
      past: bots.flatMap((bot) => bot.jobs.filter(ended)).map((job) => ({ ...job, run: null })),
      limits: limitsOf(bots.flatMap((bot) => bot.chats.filter((chat) => since.has(chat.id)).map((chat) => ({ id: chat.id, host, chats: [chat] }))), signal, sent.now),
      links: new Map(bots.flatMap((bot) => bot.jobs.flatMap((job) => {
        const chat = chatOf(bot, job.source);
        return chat ? [[job.id, chat]] : [];
      })))
    };
  } catch (error) {
    console.error("그룹 밖의 봇을 읽지 못했습니다:", messageOf(error));
    return NOBODY;
  }
};
var onIt = (item, { pass, answered }) => !isOwn(item) && (!answered && !item.home || isOn(item, pass));
var DONE2 = new Set(["wait", "gone"]);
var running2 = ({ doing }) => !!doing && !DONE2.has(doing.kind);
var outsideOf = (members, { bots, work, limits, links }, { byJob, byChat, toJob }) => {
  const handed = (chat) => {
    const found = chat ? byChat(chat) : null;
    return found && members.includes(found.pass.from) ? found : null;
  };
  const given = (item) => {
    if (!running2(item))
      return [];
    if (item.kind === "chat") {
      const { run: _run, bot: _bot, host: _host, source: _source, sign: _sign, handed: _handed, ...rest } = item, found = handed(item.id);
      return found && onIt(item, found) ? [{ ...rest, title: found.pass.title, at: found.pass.at, asked: null, by: found.pass, got: [] }] : [];
    }
    const { run: _run, bot: _bot, host: _host, source: _source, ...rest } = item, known = byJob(item.id), from = handed(links.get(item.id))?.pass, by = known ?? (from && from.at <= (item.at ?? 0) + LATE2 ? from : null);
    return by && members.includes(by.from) ? [{ ...rest, by, got: toJob(item.id) }] : [];
  };
  return bots.flatMap(({ id, seen, asks, chats }) => {
    const open = new Set(chats.filter((chat) => !chat.home && handed(chat.id)?.answered === false).map((chat) => chat.id)), works = work.filter((item) => item.bot === id).flatMap(given), mine = asks.filter((ask) => ask.chat && open.has(ask.chat)), limit = [...open].flatMap((chat) => limits.get(chat) ?? [])[0] ?? null;
    return works.length || mine.length || limit ? [{ id, seen, asks: mine, waits: [], held: 0, next: null, limit, work: works }] : [];
  });
};

// src/flow/host.ts
var BACK_MS = 2000;
var activeOf = (bots) => bots.flatMap((bot) => bot.jobs.filter((job) => !ended(job)));
var readLetters = async (host, lists, signal) => {
  const first = !mailOf(host).length, letters = readMail(host, get, signal).catch((error) => {
    console.error("메시지를 읽지 못했습니다:", messageOf(error));
  });
  const [bots] = await Promise.all([lists, letters]), since = Math.min(Date.now(), ...activeOf(bots).map((job) => job.at ?? Infinity)) - WINDOW;
  const back = reachBack(host, since).catch((error) => console.error("오래된 메시지를 읽지 못했습니다:", messageOf(error)));
  if (first)
    await Promise.race([back, pause(BACK_MS)]);
  return mailOf(host);
};
var REST_MS3 = 12000;
var latest2 = new Map;
var readHost = async (host, picked, all, lang) => {
  const signal = await readSignal(host);
  const old = latest2.get(host), at = Date.now(), asked = JSON.stringify([lang, picked.map(({ id, name, paused }) => [id, name, paused])]);
  if (old?.asked === asked && still(old, signal, at) && at - old.at < REST_MS3)
    return old.found;
  const found = await readAll(host, picked, all, lang, signal);
  latest2 = signal && ![...found.bots, ...found.outside.bots].some((bot) => bot.partial || bot.asks.length) ? put(latest2, host, { at, mark: signal.rev, asked, found }) : drop(latest2, host);
  return found;
};
var readAll = async (host, picked, all, lang, signal) => {
  const reading = readBots(host, picked, signal), sessions = readSessions(host, Date.now(), get, signal), known = readPlans(host, signal);
  const readTalks = async () => {
    const [bots, { working, asking }, plans] = await Promise.all([reading, sessions, known]), byId = new Map([...working, ...asking].map((agent) => [agent.orcaSessionId, agent]));
    const talks = bots.flatMap((bot) => bot.chats.flatMap((chat) => {
      const session = byId.get(chat.id);
      return session ? [{ bot, chat, session }] : [];
    }));
    return pool(talks, 6, (talk) => readChat(talk, plans, lang, noteTail, signal));
  };
  const [bots, { working, asking, names, truncated }, letters, planned, jobs, chats] = await Promise.all([
    reading,
    sessions,
    readLetters(host, reading, signal),
    known,
    reading.then((found) => pool(activeOf(found), 8, (job) => readJob(job, lang, signal))),
    readTalks()
  ]);
  const now = Date.now(), byName = new Map(all.filter((bot) => bot.host === host).map((bot) => [bot.name, bot.id]));
  const past = bots.flatMap((bot) => bot.jobs.filter(ended)).map((job) => ({ ...job, run: null })), chatsOf = (list) => list.flatMap((bot) => bot.chats.map((chat) => [chat.id, bot.id]));
  const sessionBot = [...names.flatMap(({ id, title }) => {
    const bot = byName.get(title ?? "");
    return id && bot ? [[id, bot]] : [];
  }), ...chatsOf(bots)];
  const outside = picked.length ? await readOutside({ host, all, sessions: { working, asking, names }, planned, lang, signal, letters, jobs: [...jobs, ...past], sessionBot, picked: new Set(picked.map((bot) => bot.id)), now }) : NOBODY, read = [...bots, ...outside.bots], seen = new Set(read.map((bot) => bot.id));
  const aside = await readAside(host, all.filter((bot) => bot.host === host && !seen.has(bot.id)));
  forgetOutputs(now);
  watchLists(host, { working, names }, read);
  watchOf(host).done(read.map((bot) => bot.id), new Set([...chats, ...outside.work].map((item) => item.id)), now);
  return {
    host,
    planned,
    bots,
    letters,
    truncated,
    outside,
    past,
    work: [...jobs, ...chats],
    next: new Map(picked.map((bot) => [bot.id, nextOf(planned.plans, bot, now)])),
    limits: limitsOf(bots, signal, now),
    items: linkItems([...read, ...aside]),
    sessionBot: [...sessionBot, ...chatsOf(outside.bots)]
  };
};

// src/flow/today.ts
var LATEST = 200;
var OPEN2 = new Set(["working", "waiting", "needs_you"]);
var once2 = (list) => [...new Map(list.toReversed().map((item) => [item.id, item])).values()];
var newest2 = (a, b) => b.at - a.at;
var todayOf = (members, ended, open, isLive, now) => {
  const day = dayOf(now), done = once2(members.flatMap((id) => ended.get(id) ?? [])).sort(newest2), closed = new Set(done.map(({ id }) => id));
  const going = once2(members.flatMap((bot) => (open.get(bot) ?? []).flatMap((item) => {
    const { id, title, state, note } = item, at = item.at ?? new Date(now).setMinutes(0, 0, 0);
    return OPEN2.has(state) && !closed.has(id) && (at >= day || state === "working" && isLive(item)) ? [{ id, bot, title, state, at, note }] : [];
  })));
  const all = [...done.map((item) => ({ ...item, state: "done" })), ...going];
  if (!all.length)
    return null;
  const cells = Map.groupBy(all.map(({ at, state, bot }) => ({ hour: at < day ? -1 : new Date(at).getHours(), state, bot })), ({ hour, state, bot }) => `${hour} ${state} ${bot}`);
  return { moved: [...cells.values()].flatMap(([cell, ...more]) => cell ? [{ ...cell, count: more.length + 1 }] : []).sort((a, b) => a.hour - b.hour), latest: all.toSorted(newest2).slice(0, LATEST) };
};

// src/flow/trace.ts
var kept5 = null;
var trace = ({ letters, jobs, sessionBot, all }) => {
  const now = Date.now(), key = JSON.stringify([
    Math.floor(now / 60000),
    letters.map((box) => [box.length, box[0]?.id, box.at(-1)?.id]),
    jobs.map(({ id, bot, dispatch, run, title, at }) => [id, bot, dispatch, run, title, at]),
    sessionBot,
    all.map(({ id, name }) => [id, name])
  ]);
  if (kept5?.key === key)
    return kept5.found;
  const found = handoffs({ messages: letters.flat(), jobs, sessionBot: new Map(sessionBot), aliases: aliasesOf(all), now });
  kept5 = { key, found };
  return found;
};

// src/flow/unread.ts
var offlineIn = (listed, away, machines) => [...new Set([...listed, ...away.map((id) => machines.find((item) => id && item.id === id)?.name ?? id)])];
var unreadIn = (bots, { read, known, away }) => bots.filter((id) => !read.has(id) && (known.has(id) || away));

// src/flow/read.ts
var GROUPS2 = object({ groups: array(object({ id: string2(), bots: array(string2()).check(_maxLength(1000)) })).check(_maxLength(30)), lang: _default(_enum(["ko", "en"]), "ko") });
var HEARD_MS = 500;
var heardBy = async (hosts, linked) => {
  const from = hosts.flatMap(({ bots, planned, letters }) => bots.filter((bot) => linked.has(bot.id)).map((bot) => ({ bot, planned, letters }))), late = new Promise((done) => {
    setTimeout(done, HEARD_MS).unref();
  });
  return new Map(await Promise.all(from.map(async (item) => [item.bot.id, await Promise.race([readHeard(item), late.then(() => heardNow(item))])])));
};
var ENDED_MS = 500;
var endedBy = (picked, lists) => {
  const bots = picked.flatMap((bot) => {
    const list = lists.get(bot.id);
    return list ? [{ bot, done: list.done }] : [];
  });
  const reading = pool(bots, 8, async ({ bot, done }) => [bot.id, await readEnded(bot, done)]).then((found) => new Map(found));
  return within(reading, ENDED_MS, new Map(bots.map(({ bot }) => [bot.id, endedNow(bot.id)])));
};
var LATE_MS3 = 1500;
var OLD_MS = 60000;
var before = new Map;
var readInTime = async (host, picked, all, lang) => {
  const asked = JSON.stringify([lang, picked.map(({ id, name, paused }) => [id, name, paused])]), old = before.get(host);
  const reading = once(`flow ${host} ${asked}`, () => reach(host, () => readHost(host, picked, all, lang), () => knock(host))).then((found) => {
    before = put(before, host, { asked, at: Date.now(), found });
    return found;
  });
  return host && old?.asked === asked && Date.now() - old.at < OLD_MS ? within(reading, LATE_MS3, old.found) : reading;
};
var pickedIn = (input) => GROUPS2.parse(input).groups.flatMap((group) => group.bots);
var readFlow = async (input) => {
  const { groups, lang } = GROUPS2.parse(input), { bots: all, offline, off, hosts: machines } = await readRoster(), wanted = new Set(groups.flatMap((group) => group.bots));
  const picked = all.filter((bot) => wanted.has(bot.id)), hosts = [...new Set(picked.map((bot) => bot.host))];
  const readOne = (host) => readInTime(host, picked.filter((bot) => bot.host === host), all, lang).catch((error) => {
    console.error("컴퓨터 하나를 읽지 못했습니다:", messageOf(error));
    return host;
  });
  const found = await Promise.all(hosts.map(readOne)), ready = found.filter((item) => typeof item !== "string"), away = found.filter((item) => typeof item === "string");
  if (hosts.length && !ready.length)
    throw new Error("읽은 컴퓨터가 없습니다");
  const work = ready.flatMap((item) => item.work), bots = new Map(ready.flatMap((item) => item.bots).map((bot) => [bot.id, bot])), next = new Map(ready.flatMap((item) => [...item.next])), limits = new Map(ready.flatMap((item) => [...item.limits]));
  const jobsIn = ({ work, past }) => [...work.filter((item) => item.kind === "job"), ...past];
  const linked = trace({ letters: ready.map((item) => item.letters), jobs: ready.flatMap((item) => [...jobsIn(item), ...jobsIn(item.outside)]), sessionBot: ready.flatMap((item) => item.sessionBot), all });
  const { between, toJob } = linked, names = new Map(ready.map((item) => [item.host, numbered(item.items)])), hostOf = new Map(all.map((bot) => [bot.id, bot.host]));
  const chain = chainOf({ bots: ready.flatMap((item) => [...item.bots, ...item.outside.bots]), work: ready.flatMap((item) => [...item.work, ...item.outside.work]), linked, named: (host, title) => names.get(host)?.(title) ?? null });
  const show = (live) => {
    const origin = chain.of(live), { by } = origin, { run: _run, bot: _bot, host: _host, source: _source, ...item } = live, rest = { ...origin, got: toJob(live.id) };
    if (item.kind === "job")
      return { ...item, ...rest };
    const { handed: _handed, ...talk } = item;
    return by ? { ...talk, ...rest, title: by.title, at: talk.at ?? by.at, asked: null } : { ...talk, ...rest };
  };
  const seen = { read: new Set(bots.keys()), known: new Set(all.map((bot) => bot.id)), away: offline.length > 0 || away.length > 0 };
  const own = groups.map((group) => {
    const members = group.bots.filter((id) => bots.has(id)), works = work.filter((item) => members.includes(item.bot)).map((item) => ({ ...show(item), bot: item.bot, sign: item.kind === "chat" ? item.sign : null }));
    const outside = ready.flatMap((item) => outsideOf(members, item.outside, linked)).map((bot) => ({ ...bot, work: bot.work.map((item) => ({ ...item, ...chain.above(item, hostOf.get(bot.id) ?? "") })) })), items = ready.flatMap((item) => itemsFor(members, item.items, [...works, ...outside.flatMap((bot) => bot.work)]));
    return { id: group.id, members, works, items, isLive: liveWith([...works, ...outside.flatMap((bot) => bot.work)]), handoffs: between(members, members.filter((id) => works.some((item) => item.bot === id)), new Set(works.flatMap((item) => item.by?.id ?? []))), unread: unreadIn(group.bots, seen), outside };
  });
  const [heard, ended] = await Promise.all([heardBy(ready, new Set(own.flatMap(linkedIn2))), endedBy(picked, bots)]), now = Date.now(), open = new Map([...bots].map(([id, bot]) => [id, bot.items]));
  return {
    at: now,
    truncated: ready.some((item) => item.truncated),
    partial: [...bots.values()].filter((bot) => bot.partial).map((bot) => bot.id),
    offline: offlineIn(offline, away, machines),
    off: off.filter((host) => hosts.includes(host)),
    people: all.map(({ about: _about, ...bot }) => bot),
    hosts: machines,
    groups: own.map((group) => ({
      id: group.id,
      told: toldFor(group, heard, now),
      handoffs: group.handoffs,
      unread: group.unread,
      outside: group.outside,
      items: group.items,
      today: todayOf(group.members, ended, open, group.isLive, now),
      bots: group.members.flatMap((id) => bots.get(id) ?? []).map(({ id, seen, asks, waits, held }) => ({ id, seen, asks, waits, held, next: next.get(id) ?? null, limit: limits.get(id) ?? null, work: group.works.filter((item) => item.bot === id).map(({ bot: _bot, sign: _sign, ...item }) => item) }))
    }))
  };
};

// src/index.ts
var RECENT_MS2 = 120000;
var FACE = object({ id: string2(), from: _default(number2().check(int(), _gte(0)), 0) });
var roster = (maxAge) => once("bots", () => readRoster(maxAge)).catch(failing("봇 목록 조회 실패"));
var CHOOSING_MS = 5000;
var botOf2 = async (id) => (await roster()).bots.find((bot) => bot.id === id);
var src_default = (orca) => {
  const watch = watchAsks(orca);
  keepTeams(orca);
  let last = null;
  orca.panels.handle("bots.list", () => roster(CHOOSING_MS));
  orca.panels.handle("bots.face", async (input) => {
    const { id, from } = FACE.parse(input), bot = await botOf2(id);
    return bot ? once(`face ${id} ${from}`, () => facePart(id, from, () => faceOf(id, bot.host))).catch(failing("봇 얼굴 조회 실패")) : { image: null, emoji: null };
  });
  orca.panels.handle("chat.open", async (input) => {
    const { bot: id, chat, item, dispatch } = OPEN.parse(input), bot = await botOf2(id);
    return bot ? once(`open ${id} ${dispatch ?? item ?? chat ?? ""}`, () => dispatch ? openJob(bot, dispatch) : openAsk(orca.host, bot, { item, chat })).catch(failing("봇 대화 열기 실패")) : { opened: false };
  });
  orca.panels.handle("flow.read", (input) => {
    const key = JSON.stringify(input);
    return once(`flow ${key}`, async () => {
      const flow = await readFlow(input);
      last = { key, flow };
      watch.seen(flow, pickedIn(input));
      return flow;
    }).catch(failing("Orca 상태 조회 실패"));
  });
  orca.panels.handle("flow.last", (input) => last && last.key === JSON.stringify(input) && Date.now() - last.flow.at < RECENT_MS2 ? last.flow : null);
};
export {
  src_default as default
};
