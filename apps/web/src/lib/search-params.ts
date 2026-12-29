/** The value when the API would accept it, otherwise undefined: an edited URL still opens the page. */
export function readParam<T>(schema: { safeParse: (value: unknown) => { data?: T } }, value: unknown) {
  if (value === undefined) return undefined;
  return schema.safeParse(value).data;
}
