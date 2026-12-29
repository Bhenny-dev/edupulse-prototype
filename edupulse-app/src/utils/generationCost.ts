type Price = { name: string; input: number; output: number }

// Anthropic's list prices in US dollars per million tokens, checked on 29 December 2026 at
// platform.claude.com/docs/en/about-claude/pricing. A model that is not listed here gets no estimate.
const PRICES: Record<string, Price | undefined> = {
  'claude-haiku-5-5': { name: 'Claude Haiku 5.5', input: 0.1, output: 0.5 },
  'claude-sonnet-5-6': { name: 'Claude Sonnet 5.6', input: 2, output: 10 },
  'claude-opus-5-6': { name: 'Claude Opus 5.6', input: 4, output: 20 },
}

// Assumed, not measured: the tokens one drafting request reads and writes, thinking included.
const REQUEST = { input: 6250, output: 5250 }

export const modelName = (model: string) => PRICES[model]?.name || model

/** What a number of drafting requests costs in US dollars, or nothing when the model's price is unknown. */
export function estimateCost(model: string, requests: number) {
  const price = PRICES[model]
  return price && requests * (REQUEST.input * price.input + REQUEST.output * price.output) / 1_000_000
}

export const dollars = (amount: number) => amount < 0.01 ? 'less than $0.01' : `$${amount.toFixed(2)}`
