import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { CATEGORY_KEYS, type ProductInput } from '@sach/shared';

/** Reads a photo of an Indian food pack with Claude and returns a draft product for the person to check. */

const num = z.number().nullable();
const LabelSchema = z.object({
  name: z.string().nullable(),
  brand: z.string().nullable(),
  category: z.enum(CATEGORY_KEYS as [string, ...string[]]),
  drink: z.boolean(),
  per100: z.object({ kcal: num, sugar: num, sat: num, trans: num, sodiumMg: num, fibre: num, protein: num }),
  servingSize: num,
  ingredients: z.string(),
  claims: z.string(),
  unreadable: z.string(),
});

const PROMPT = `You read Indian packaged-food labels from photos: the back of the pack, and maybe the front.

Fill every field from what is printed:
- name and brand as shown on the pack.
- category: biscuit, malt (health and malt drink powders), drink (liquids), bar, ghee (ghee, butter, oils, fats), noodles, snack (chips, namkeen), cereal, dairy, or other.
- drink: true only when the product is sold as a liquid and its table is per 100 ml.
- per100: values from the per 100 g or per 100 ml column. If only per-serving values are printed, convert them using the serving size. If salt is given instead of sodium, sodiumMg is salt in grams times 400. Sugar is total sugars.
- servingSize in g or ml.
- ingredients: the ingredient list copied exactly as printed, in English, keeping INS numbers, brackets and percentages.
- claims: words on the front of the pack such as multigrain, healthy, high protein, no added sugar, comma separated; empty if none are visible.
- unreadable: anything you could not read, or empty.

Use null for any number that is not visible. Never guess a value. Translate Hindi or other Indian languages into English.`;

export interface LabelImage {
  mediaType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';
  data: string;
}

export interface LabelDraft {
  product: ProductInput;
  missing: string[];
  unreadable: string;
}

export class LabelReadError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export interface LabelReader {
  read(images: LabelImage[]): Promise<LabelDraft>;
}

export function labelReader(model: string): LabelReader {
  let client: Anthropic | null = null;
  return {
    async read(images) {
      try {
        client ??= new Anthropic();
        const response = await client.beta.messages.parse({
          model,
          max_tokens: 16000,
          // If a safety classifier declines, the API retries on a fallback model in the same call.
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          output_config: { effort: 'medium', format: betaZodOutputFormat(LabelSchema) },
          messages: [
            {
              role: 'user',
              content: [
                ...images.map((img) => ({
                  type: 'image' as const,
                  source: { type: 'base64' as const, media_type: img.mediaType, data: img.data },
                })),
                { type: 'text', text: PROMPT },
              ],
            },
          ],
        });
        if (response.stop_reason === 'refusal') throw new LabelReadError('Claude declined to read this photo.', 422);
        const out = response.parsed_output;
        if (!out) throw new LabelReadError('Could not read the label. Try a flatter, better-lit photo.', 422);
        const q = out.per100;
        const missing = Object.entries(q)
          .filter(([, v]) => v == null)
          .map(([k]) => k);
        const v = (x: number | null) => (x == null || !Number.isFinite(x) || x < 0 ? 0 : x);
        return {
          missing,
          unreadable: out.unreadable,
          product: {
            name: out.name || 'Scanned product',
            brand: out.brand,
            category: out.category as ProductInput['category'],
            drink: out.drink,
            serving: out.servingSize,
            ingredients: out.ingredients,
            claims: out.claims,
            n: { kcal: v(q.kcal), sugar: v(q.sugar), sat: v(q.sat), trans: v(q.trans), na: v(q.sodiumMg), fibre: v(q.fibre), protein: v(q.protein) },
          },
        };
      } catch (e) {
        if (e instanceof LabelReadError) throw e;
        if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError)
          throw new LabelReadError('Label reading is not set up on this server: add an Anthropic API key.', 503);
        if (e instanceof Anthropic.RateLimitError) throw new LabelReadError('Too many label reads right now. Try again in a minute.', 429);
        if (e instanceof Anthropic.BadRequestError) throw new LabelReadError('That image could not be read. Try a JPEG or PNG photo.', 400);
        if (e instanceof Anthropic.APIError) throw new LabelReadError('The label reader is unavailable. Try again shortly.', 502);
        if (e instanceof Error && /api key|apiKey|credentials|authentication/i.test(e.message))
          throw new LabelReadError('Label reading is not set up on this server: add an Anthropic API key.', 503);
        throw e;
      }
    },
  };
}
