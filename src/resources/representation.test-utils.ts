/**
 * The top-level fields of the custom representation a request url asks for, such as uuid and course for
 * `v=custom:(uuid,course:(uuid))`. Searches return only uuid and display unless they ask for more.
 */
export function requestedFields(url: string) {
  return topLevelFields(new URLSearchParams(url.split('?')[1]).get('v') ?? '');
}

function topLevelFields(representation: string) {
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
