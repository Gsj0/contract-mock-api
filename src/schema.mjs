// A validator small enough to read in one sitting: required fields, types, enums,
// patterns, array sizes. No dependencies, so the mock can run anywhere Node runs.

export function validate(value, schema, path = '$') {
  const errors = [];
  if (!schema) return errors;

  if (schema.type === 'array') {
    if (!Array.isArray(value)) {
      errors.push(`${path} must be an array`);
      return errors;
    }
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      errors.push(`${path} must have at least ${schema.minItems} item(s), got ${value.length}`);
    }
    if (schema.items) {
      value.forEach((item, i) => errors.push(...validate(item, schema.items, `${path}[${i}]`)));
    }
    return errors;
  }

  if (schema.type === 'string' && typeof value !== 'string') {
    errors.push(`${path} must be a string`);
    return errors;
  }
  if (schema.type === 'number' && typeof value !== 'number') {
    errors.push(`${path} must be a number`);
    return errors;
  }
  if (schema.type === 'boolean' && typeof value !== 'boolean') {
    errors.push(`${path} must be a boolean`);
    return errors;
  }
  if (schema.enum && !schema.enum.includes(value)) {
    errors.push(`${path} must be one of ${schema.enum.join(', ')}, got ${JSON.stringify(value)}`);
  }
  if (schema.pattern && typeof value === 'string' && !new RegExp(schema.pattern).test(value)) {
    errors.push(`${path} must match ${schema.pattern}, got ${JSON.stringify(value)}`);
  }
  return errors;
}

export function validateBody(body, schema) {
  const errors = [];
  if (!schema) return errors;
  for (const field of schema.required ?? []) {
    if (body === null || body === undefined || body[field] === undefined) {
      errors.push(`$.${field} is required`);
    }
  }
  for (const [field, fieldSchema] of Object.entries(schema.properties ?? {})) {
    if (body && body[field] !== undefined) {
      errors.push(...validate(body[field], fieldSchema, `$.${field}`));
    }
  }
  const allowed = new Set(Object.keys(schema.properties ?? {}));
  for (const key of Object.keys(body ?? {})) {
    if (allowed.size > 0 && !allowed.has(key)) errors.push(`$.${key} is not part of the contract`);
  }
  return errors;
}

export function validateParams(params, schema) {
  const errors = [];
  for (const [name, fieldSchema] of Object.entries(schema ?? {})) {
    if (params[name] === undefined) {
      errors.push(`$${name} is required`);
      continue;
    }
    errors.push(...validate(params[name], fieldSchema, `$${name}`));
  }
  return errors;
}
