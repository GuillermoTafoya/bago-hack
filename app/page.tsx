'use client';

import { useEffect, useMemo, useState } from 'react';

type FormState = {
  usuario: string;
  trabajo: string;
  friccion: string;
  intervencion: string;
  accion: string;
  metrica: string;
  riesgo: string;
  defensa: string;
};

type Criterion = { id: string; label: string; score: number; reason: string; fix: string };
type Evaluation = {
  total_score: number;
  verdict: string;
  thesis: string;
  criteria: Criterion[];
  biggest_risk: string;
  guardrail: string;
  best_next_action: string;
  pitch_summary: string;
  source?: 'ai' | 'local-fallback';
};

const initial: FormState = {
  usuario: '',
  trabajo: '',
  friccion: '',
  intervencion: '',
  accion: '',
  metrica: '',
  riesgo: '',
  defensa: ''
};

const fields: Array<{ key: keyof FormState; label: string; hint: string; placeholder: string; full?: boolean; area?: boolean }> = [
  { key: 'usuario', label: 'Usuario exacto', hint: 'quien lo usaria', placeholder: 'Ej. representante medico / paciente cronico / analista de PV' },
  { key: 'trabajo', label: 'Trabajo', hint: 'que intenta hacer', placeholder: 'Ej. preparar visita, reportar sintomas, clasificar intake' },
  { key: 'friccion', label: 'Friccion', hint: 'donde falla hoy', placeholder: 'Describe el cuello de botella actual.', full: true, area: true },
  { key: 'intervencion', label: 'Intervencion IA', hint: 'que decide, genera o prioriza', placeholder: 'Ej. prioriza reportes con evidencia' },
  { key: 'accion', label: 'Accion cerrada', hint: 'que queda hecho', placeholder: 'Ej. ticket listo, alerta enviada, CRM actualizado' },
  { key: 'metrica', label: 'Metrica a 90 dias', hint: 'que cambia', placeholder: 'Ej. tiempo de revision, adherencia, follow-up' },
  { key: 'riesgo', label: 'Riesgo critico', hint: 'que puede salir mal', placeholder: 'Ej. alucinacion, claim no aprobado, privacidad' },
  { key: 'defensa', label: 'Guardrail / defensa', hint: 'que lo hace confiable o dificil de copiar', placeholder: 'Ej. fuentes aprobadas, eval set propio, workflow integrado, feedback real.', full: true, area: true }
];

function wordScore(text: string, goodWords = 6) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  if (!words) return 0;
  if (words >= goodWords) return 3;
  if (words >= 3) return 2;
  return 1;
}

function verdictFor(score: number) {
  if (score >= 16) return 'Tesis defendible';
  if (score >= 10) return 'Prototipo prometedor';
  return 'Demo / exploracion';
}

function localEvaluation(form: FormState): Evaluation {
  const generic = (text: string) => /^(chatbot|asistente|ayuda|mejorar|optimizar)$/i.test(text.trim()) ? 1 : 0;
  const criteria: Criterion[] = [
    {
      id: 'usuario_trabajo',
      label: 'Usuario y trabajo',
      score: Math.max(0, Math.min(3, wordScore(form.usuario, 4) + wordScore(form.trabajo, 4) - 3)),
      reason: 'Debe nombrar un usuario y una tarea concreta.',
      fix: 'Acota el usuario y el trabajo del lunes.'
    },
    {
      id: 'friccion',
      label: 'Friccion',
      score: wordScore(form.friccion, 8),
      reason: 'Debe explicar donde falla el flujo actual.',
      fix: 'Especifica el cuello de botella y su costo.'
    },
    {
      id: 'intervencion',
      label: 'Intervencion IA',
      score: Math.max(0, wordScore(form.intervencion, 5) - generic(form.intervencion)),
      reason: 'Debe decidir, generar o priorizar algo especifico.',
      fix: 'Cambia "ayuda" por una decision o accion concreta.'
    },
    {
      id: 'accion',
      label: 'Accion cerrada',
      score: Math.max(0, wordScore(form.accion, 4) - generic(form.accion)),
      reason: 'Debe dejar algo hecho en el workflow.',
      fix: 'Define que registro, alerta, ticket o handoff queda listo.'
    },
    {
      id: 'metrica',
      label: 'Metrica',
      score: wordScore(form.metrica, 4),
      reason: 'Debe poder medirse en 90 dias.',
      fix: 'Elige un KPI observable, no una promesa vaga.'
    },
    {
      id: 'riesgo_guardrail',
      label: 'Riesgo / guardrail',
      score: Math.max(0, Math.min(3, wordScore(form.riesgo, 3) + wordScore(form.defensa, 5) - 2)),
      reason: 'Debe controlar riesgo y confianza.',
      fix: 'Agrega fuente, humano en loop o limite explicito.'
    },
    {
      id: 'defensa',
      label: 'Defensa',
      score: Math.max(0, wordScore(form.defensa, 8) - generic(form.defensa)),
      reason: 'Debe incluir contexto, workflow, evals o feedback propio.',
      fix: 'Identifica que mejora con mas uso real.'
    }
  ];
  const total = criteria.reduce((s, c) => s + c.score, 0);
  return {
    total_score: total,
    verdict: verdictFor(total),
    thesis: `Para ${form.usuario || '[usuario]'}, que hoy intenta ${form.trabajo || '[trabajo]'}, el cuello de botella es ${form.friccion || '[friccion]'}. Usamos GenAI para ${form.intervencion || '[intervencion]'}, cerrando ${form.accion || '[accion]'} y mejorando ${form.metrica || '[metrica]'}.`,
    criteria,
    biggest_risk: form.riesgo || 'Riesgo no definido.',
    guardrail: form.defensa || 'Guardrail no definido.',
    best_next_action: 'Redisena el criterio con menor puntaje antes de programar.',
    pitch_summary: 'Cuenta usuario, dolor, flujo, demo critica, guardrail y metrica.',
    source: 'local-fallback'
  };
}

export default function Page() {
  const [form, setForm] = useState<FormState>(initial);
  const [eventCode, setEventCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [evaluation, setEvaluation] = useState<Evaluation>(() => localEvaluation(initial));

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('code');
    if (code) setEventCode(code);
  }, []);

  const canEvaluate = useMemo(() => Object.values(form).some(Boolean), [form]);

  function update(key: keyof FormState, value: string) {
    setForm(prev => ({ ...prev, [key]: value }));
  }

  async function evaluate() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(eventCode ? { 'x-event-code': eventCode } : {}) },
        body: JSON.stringify(form)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'No se pudo evaluar con IA.');
      setEvaluation({ ...data, source: 'ai' });
    } catch (e) {
      const fallback = localEvaluation(form);
      setEvaluation(fallback);
      setError(e instanceof Error ? e.message : 'Fallo la evaluacion con IA; usando fallback local.');
    } finally {
      setLoading(false);
    }
  }

  async function copyOutput() {
    const text = `${evaluation.thesis}\n\nScore: ${evaluation.total_score}/21 - ${evaluation.verdict}\nRiesgo: ${evaluation.biggest_risk}\nGuardrail: ${evaluation.guardrail}\nSiguiente accion: ${evaluation.best_next_action}\n\nPitch: ${evaluation.pitch_summary}`;
    await navigator.clipboard?.writeText(text);
  }

  return (
    <>
      <header>
        <div className="eyebrow">Hackaton Desafio IA Bago Peru 2026</div>
        <h1>Product Thesis Stress Test</h1>
        <p className="lead">Convierte una idea amplia en una tesis defendible: usuario, trabajo, friccion, intervencion, accion, metrica, riesgo y defensa.</p>
        <div className="bar" />
      </header>
      <main>
        <section className="panel">
          <div className="notice">
            <b>Uso para el hackaton:</b> no ingreses datos personales, de pacientes, clinicos reales, confidenciales o propietarios. Usa descripciones generalizadas o ejemplos ficticios. El evaluador juzga diseno de producto, no entrega consejo medico.
          </div>
          <div className="grid">
            {fields.map(f => (
              <div key={f.key} className={f.full ? 'full' : ''}>
                <label>{f.label} <span className="hint">{f.hint}</span></label>
                {f.area ? (
                  <textarea maxLength={900} value={form[f.key]} onChange={e => update(f.key, e.target.value)} placeholder={f.placeholder} />
                ) : (
                  <input maxLength={900} value={form[f.key]} onChange={e => update(f.key, e.target.value)} placeholder={f.placeholder} />
                )}
              </div>
            ))}
          </div>
          <div className="actions">
            <button className="primary" disabled={!canEvaluate || loading} onClick={evaluate}>{loading ? 'Evaluando...' : 'Evaluar con IA'}</button>
            <button className="secondary" onClick={copyOutput}>Copiar output</button>
            <button className="ghost" onClick={() => { setForm(initial); setEvaluation(localEvaluation(initial)); setError(''); }}>Limpiar</button>
          </div>
        </section>
        <aside className="panel result">
          <div className="score">
            <div className="scoreNum">{evaluation.total_score}</div>
            <div className="scoreText">
              <b>{evaluation.verdict}</b>
              <span>{evaluation.total_score}/21 puntos</span>
              <div className="meta">{evaluation.source === 'ai' ? 'Evaluacion LLM' : 'Fallback local'}</div>
            </div>
          </div>
          {error && <div className="warn danger">{error}</div>}
          <div className="output"><h3>Tesis</h3><p>{evaluation.thesis}</p></div>
          <div className="output">
            <h3>Diagnostico</h3>
            <p><b>Riesgo:</b> {evaluation.biggest_risk}</p>
            <p><b>Guardrail:</b> {evaluation.guardrail}</p>
            <p><b>Siguiente accion:</b> {evaluation.best_next_action}</p>
          </div>
          <div className="output"><h3>Pitch-ready</h3><p>{evaluation.pitch_summary}</p></div>
          <div className="criteria">
            {evaluation.criteria.map(c => (
              <div className="crit" key={c.id}>
                <div className="badge">{c.score}</div>
                <div><b>{c.label}</b><small>{c.reason}</small><small><b>Fix:</b> {c.fix}</small></div>
              </div>
            ))}
          </div>
        </aside>
      </main>
      <footer>La app no almacena respuestas. El endpoint server-side manda el canvas al modelo para generar la evaluacion. Para una version publica, usa presupuesto limitado, rate limiting y un codigo de evento.</footer>
    </>
  );
}
