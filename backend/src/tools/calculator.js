import { z } from 'zod';

export const calculatorInputSchema = z.object({
  operation: z.enum(['check_budget', 'per_person', 'sum_items', 'sum_hours']),
  items: z
    .array(
      z.object({
        label: z.string().min(1),
        amount: z.number().nonnegative()
      })
    )
    .default([]),
  budget_limit: z.number().nonnegative().optional(),
  headcount: z.number().int().positive().optional()
});

export const calculatorOutputSchema = z.object({
  operation: z.string(),
  total: z.number(),
  per_person: z.number().nullable(),
  budget_limit: z.number().nullable(),
  within_budget: z.boolean().nullable(),
  remaining_or_over_by: z.number().nullable(),
  breakdown: z.array(
    z.object({
      label: z.string(),
      amount: z.number()
    })
  )
});

export async function runCalculatorTool(rawInput) {
  const input = calculatorInputSchema.parse(rawInput);
  const total = Number(
    input.items.reduce((acc, item) => acc + item.amount, 0).toFixed(2)
  );

  const perPerson =
    input.headcount && input.headcount > 0
      ? Number((total / input.headcount).toFixed(2))
      : null;

  const hasBudget = typeof input.budget_limit === 'number';
  const withinBudget = hasBudget ? total <= input.budget_limit : null;
  const diff = hasBudget ? Number((input.budget_limit - total).toFixed(2)) : null;

  const output = calculatorOutputSchema.parse({
    operation: input.operation,
    total,
    per_person: perPerson,
    budget_limit: hasBudget ? input.budget_limit : null,
    within_budget: withinBudget,
    remaining_or_over_by: diff,
    breakdown: input.items
  });

  const replanReason =
    withinBudget === false
      ? `Total estimated cost (${total}) exceeds budget limit (${input.budget_limit}) by ${Math.abs(
          diff
        )}. Reduce scope or select lower-cost options.`
      : null;

  return { ok: true, replanReason, data: output };
}
