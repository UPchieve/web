const rules = new Intl.PluralRules('en-US')

export function plural(
  count: number | string,
  one: string,
  other = `${one}s`
): string {
  return rules.select(Number(count)) === 'one' ? one : other
}
