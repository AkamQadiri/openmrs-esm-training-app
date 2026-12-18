/** The top-level fields of a custom representation such as `custom:(uuid,course:(uuid))`. */
export function topLevelFields(representation: string) {
  const fields: string[] = [];
  let depth = 0;
  let field = '';
  for (const char of representation.replace(/^custom:\(/, '').replace(/\)$/, '')) {
    if (char === ',' && depth === 0) {
      fields.push(field);
      field = '';
      continue;
    }
    depth += char === '(' ? 1 : char === ')' ? -1 : 0;
    if (depth === 0 && char !== ')') {
      field += char;
    }
  }
  return [...fields, field].map((name) => name.split(':')[0]);
}
