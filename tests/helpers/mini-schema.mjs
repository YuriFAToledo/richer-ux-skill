// Minimal JSON Schema (2020-12 subset) validator, enough for this repo's schemas. Zero dependencies.
// Supports: type, enum, const, required, properties, additionalProperties(false|schema), items, minItems,
// uniqueItems, minLength, minimum, pattern, format (ignored), $ref (#/$defs/...), allOf, if/then, contains.
export function validate(schema, data, root = schema, at = '$') {
  const errors = [];
  const resolve = (s) => {
    if (s && s.$ref) {
      const parts = s.$ref.replace(/^#\//, '').split('/');
      return parts.reduce((acc, p) => acc[p], root);
    }
    return s;
  };
  const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);
  const typeOk = (t, v) => (t === 'number' ? typeof v === 'number' : t === 'integer' ? Number.isInteger(v) : typeOf(v) === t);
  const s = resolve(schema);
  if (s === true || s === undefined) return errors;
  if (s === false) return [`${at}: not allowed`];
  if (s.type) {
    const types = Array.isArray(s.type) ? s.type : [s.type];
    if (!types.some((t) => typeOk(t, data))) {
      errors.push(`${at}: expected ${types.join('|')}, got ${typeOf(data)}`);
      return errors;
    }
  }
  if (s.const !== undefined && JSON.stringify(s.const) !== JSON.stringify(data)) errors.push(`${at}: must equal ${JSON.stringify(s.const)}`);
  if (s.enum && !s.enum.some((e) => JSON.stringify(e) === JSON.stringify(data))) errors.push(`${at}: ${JSON.stringify(data)} not in enum`);
  if (typeof data === 'string') {
    if (s.minLength !== undefined && data.length < s.minLength) errors.push(`${at}: shorter than ${s.minLength}`);
    if (s.pattern && !new RegExp(s.pattern, 'u').test(data)) errors.push(`${at}: does not match ${s.pattern}`);
  }
  if (typeof data === 'number' && s.minimum !== undefined && data < s.minimum) errors.push(`${at}: below minimum ${s.minimum}`);
  if (Array.isArray(data)) {
    if (s.minItems !== undefined && data.length < s.minItems) errors.push(`${at}: fewer than ${s.minItems} items`);
    if (s.uniqueItems && new Set(data.map((d) => JSON.stringify(d))).size !== data.length) errors.push(`${at}: items not unique`);
    if (s.items) data.forEach((d, i) => errors.push(...validate(s.items, d, root, `${at}[${i}]`)));
    if (s.contains && !data.some((d) => validate(s.contains, d, root, at).length === 0)) errors.push(`${at}: no item matches contains`);
  }
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    for (const k of s.required || []) if (!(k in data)) errors.push(`${at}: missing required "${k}"`);
    const props = s.properties || {};
    for (const [k, v] of Object.entries(data)) {
      if (k in props) errors.push(...validate(props[k], v, root, `${at}.${k}`));
      else if (s.additionalProperties === false) errors.push(`${at}: unexpected property "${k}"`);
      else if (s.additionalProperties && typeof s.additionalProperties === 'object') errors.push(...validate(s.additionalProperties, v, root, `${at}.${k}`));
    }
  }
  for (const sub of s.allOf || []) errors.push(...validate(sub, data, root, at));
  if (s.if) {
    const cond = validate(s.if, data, root, at).length === 0;
    if (cond && s.then) errors.push(...validate(s.then, data, root, at));
    if (!cond && s.else) errors.push(...validate(s.else, data, root, at));
  }
  return errors;
}
