import OpenAI from 'openai';
import { zodTextFormat } from 'openai/helpers/zod';
import { z } from 'zod';

export const runtime = 'nodejs';

const Criterion = z.object({
  id: z.string(),
  label: z.string(),
  score: z.number().int().min(0).max(3),
  reason: z.string(),
  fix: z.string()
});

const Evaluation = z.object({
  total_score: z.number().int().min(0).max(21),
  verdict: z.enum(['Demo / exploracion', 'Prototipo prometedor', 'Tesis defendible']),
  thesis: z.string(),
  criteria: z.array(Criterion).length(7),
  biggest_risk: z.string(),
  guardrail: z.string(),
  best_next_action: z.string(),
  pitch_summary: z.string()
});

const fieldKeys = ['usuario', 'trabajo', 'friccion', 'intervencion', 'accion', 'metrica', 'riesgo', 'defensa'] as const;

type FieldKey = typeof fieldKeys[number];

function clean(input: unknown): Record<FieldKey, string> {
  const obj = typeof input === 'object' && input !== null ? input as Record<string, unknown> : {};
  return Object.fromEntries(
    fieldKeys.map(k => [k, String(obj[k] ?? '').replace(/\s+/g, ' ').trim().slice(0, 900)])
  ) as Record<FieldKey, string>;
}

function verdictFor(score: number) {
  if (score >= 16) return 'Tesis defendible' as const;
  if (score >= 10) return 'Prototipo prometedor' as const;
  return 'Demo / exploracion' as const;
}

export async function POST(request: Request) {
  const expectedCode = process.env.EVENT_CODE;
  const providedCode = request.headers.get('x-event-code') || '';
  if (expectedCode && providedCode !== expectedCode) {
    return Response.json({ error: 'Codigo de evento invalido.' }, { status: 401 });
  }

  if (!process.env.OPENAI_API_KEY) {
    return Response.json({ error: 'OPENAI_API_KEY no esta configurada en el servidor.' }, { status: 500 });
  }

  const body = clean(await request.json().catch(() => ({})));

  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const model = process.env.OPENAI_MODEL || 'gpt-4.1-mini';

  const instructions = `Eres un evaluador senior de producto para el Hackaton Desafio IA Bago Peru 2026.
Evaluas tesis de productos de IA Generativa en salud/farma desde producto, no desde hype.

Reglas:
- Responde en espanol claro, directo y accionable.
- No des consejo medico ni regulatorio. Evalua diseno de producto, riesgo, adopcion, metricas y defensa.
- Si el usuario escribe datos personales, de pacientes, clinicos reales, confidenciales o propietarios, no los repitas; sugiere generalizar.
- Se exigente: una idea amplia tipo "chatbot" debe recibir score bajo si no tiene usuario, accion, metrica y guardrail.
- Puntua exactamente 7 criterios de 0 a 3: Usuario y trabajo; Friccion; Intervencion IA; Accion cerrada; Metrica; Riesgo/guardrail; Defensa.
- total_score debe ser la suma exacta de los 7 criterios.
- verdict debe ser "Demo / exploracion" si total_score < 10, "Prototipo prometedor" si esta entre 10 y 15, y "Tesis defendible" si es 16 o mas.
- Usa frases cortas: reason y fix deben tener maximo 24 palabras cada uno.`;

  const input = `Evalua este canvas de producto:\n${JSON.stringify(body, null, 2)}`;

  try {
    const response = await client.responses.parse({
      model,
      instructions,
      input,
      max_output_tokens: 1200,
      store: false,
      text: { format: zodTextFormat(Evaluation, 'product_thesis_stress_test') }
    });

    if (!response.output_parsed) {
      return Response.json({ error: 'No se pudo parsear la respuesta del modelo.' }, { status: 502 });
    }

    const parsed = Evaluation.safeParse(response.output_parsed);
    if (!parsed.success) {
      return Response.json({ error: 'El modelo devolvio una respuesta inesperada.', details: parsed.error.format() }, { status: 502 });
    }

    const criteria = parsed.data.criteria.map(c => ({ ...c, score: Math.max(0, Math.min(3, c.score)) }));
    const total_score = criteria.reduce((sum, c) => sum + c.score, 0);
    return Response.json({ ...parsed.data, criteria, total_score, verdict: verdictFor(total_score) });
  } catch {
    return Response.json({ error: 'Fallo la evaluacion con IA; usando fallback local.' }, { status: 502 });
  }
}
