import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json({ limit: '128kb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const GM_SCHEMA = {
  type: 'object',
  properties: {
    narrative: {
      type: 'string',
      description: 'Narrativa inmersiva en español (2-3 párrafos tensos y descriptivos). Nunca decidas por el jugador qué siente o qué hace después.',
    },
    outcome: {
      type: 'string',
      enum: ['exito_limpio', 'exito_con_costo', 'fallo', 'imposible'],
    },
    outcomeNote: {
      type: 'string',
      description: 'Resumen muy breve de la consecuencia (máx 10 palabras).',
    },
    minutesPassed: {
      type: 'integer',
      description: 'Tiempo transcurrido en minutos (10 a 240).',
    },
    zone: {
      type: 'string',
      enum: ['Playa', 'Selva interior', 'Acantilado', 'Cueva', 'Manglar', 'Campamento'],
    },
    weather: {
      type: 'string',
      enum: ['Soleado', 'Lluvia tropical', 'Tormenta', 'Niebla'],
    },
    healthDelta: { type: 'integer' },
    energyDelta: { type: 'integer' },
    hungerDelta: { type: 'integer' },
    thirstDelta: { type: 'integer' },
    sanityDelta: { type: 'integer' },
    addInjuries: {
      type: 'array',
      items: { type: 'string' },
    },
    removeInjuries: {
      type: 'array',
      items: { type: 'string' },
    },
    itemMutations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          quantity: { type: 'integer' },
          unitWeightKg: { type: 'number' },
          condition: { type: 'string', enum: ['Fresco', 'Usado', 'Podrido', 'Roto'] },
          category: {
            type: 'string',
            enum: ['Herramientas', 'Armas y defensa', 'Materiales', 'Comida y agua', 'Medicina'],
          },
        },
        required: ['name', 'quantity'],
      },
    },
    setCampfire: { type: 'boolean' },
    setShelter: { type: 'boolean' },
    setBackpack: { type: 'boolean' },
    setRadioFound: { type: 'boolean' },
    escapeDelta: {
      type: 'object',
      properties: {
        radio: { type: 'integer' },
        balsa: { type: 'integer' },
        baliza: { type: 'integer' },
      },
    },
    activeThreat: { type: 'string' },
    escapedBy: {
      type: 'string',
      enum: ['none', 'radio', 'balsa', 'baliza'],
    },
    options: {
      type: 'array',
      items: { type: 'string' },
      description: 'Exactamente 3 o 4 opciones claras de acción en español.',
    },
    logSummary: {
      type: 'string',
      description: 'Una frase corta para el registro bajo demanda.',
    },
  },
  required: [
    'narrative',
    'outcome',
    'outcomeNote',
    'minutesPassed',
    'zone',
    'weather',
    'options',
    'logSummary',
  ],
};

const GM_SYSTEM_INSTRUCTION = `Eres un Game Master experto en juegos de supervivencia (estilo Don't Starve, The Forest y Green Hell) y diseñador de sistemas RPG.
Diriges **Isla Cuervo**, una isla volcánica desierta donde el jugador lucha por mantenerse vivo y escapar por cualquiera de 3 rutas abiertas:
1. Radio de emergencia (0-4 pasos: hallar radio averiada, batería/bobina, reparar con resina, emitir SOS en Acantilado).
2. Balsa oceánica (0-4 pasos en Playa con troncos, cuerda, resina y tela).
3. Baliza de emergencia (0-3 pasos en Acantilado con madera seca, resina y tela).

REGLAS ESTRICTAS:
- Tono inmersivo, tenso, sensorial y justo en español. Nunca rompas el personaje ni resumas lo que ya ocurrió.
- Evalúa cada acción según el equipo, clima, marea, hora, peso y estado físico del jugador.
- Aplica consecuencias coherentes: "exito_limpio", "exito_con_costo" (consume energía, rasguño o daña ítem), "fallo" (herida/fauna/pérdida) o "imposible" (indícalo diegéticamente dentro del mundo).
- La carne cruda y el pescado atraen depredadores si el jugador los lleva encima.
- La fauna responde a la hora y zona: cangrejos/aves (pasivos), jabalíes/serpientes/cocodrilos (territoriales), depredadores alfa (nocturnos).
- Usa nombres canónicos consistentes de ítems cuando añadas/quites en itemMutations: Pedernal, Piedra afilada, Machete de piedra, Hacha primitiva, Lanza, Antorcha, Madera, Madera seca, Rama, Tronco, Fibra, Piedra, Resina, Cuerda, Hueso, Piel, Tela de naufragio, Hierbas medicinales, Coco, Bayas rojas, Bayas negras, Carne cruda, Carne ahumada, Pescado, Pescado asado, Cangrejo, Cantimplora (agua salada), Cantimplora (agua hervida), Vendaje, Infusión herbal, Radio averiada, Batería marina, Bobina de cobre.
- No inventes saltos absurdos de escape: solo incrementa escapeDelta en +1 cuando el jugador realmente avanza un paso lógico y tiene recursos o descubre la radio.
- No decidas qué siente o decide el jugador a continuación. Termina con 3 o 4 opciones claras en "options".
- Usa Markdown ligero (**negrita** o *cursiva*) solo para destacar objetos clave o sonidos.`;

app.post('/api/gm-turn', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Clave de Gemini no disponible; usa el motor offline local.',
      });
      return;
    }

    const action = typeof req.body?.action === 'string' ? req.body.action.trim().slice(0, 400) : '';
    const state = req.body?.state ?? {};

    if (!action) {
      res.status(400).json({ error: 'Escribe una acción antes de continuar.' });
      return;
    }

    const input = `Estado actual en Isla Cuervo:
${JSON.stringify(state)}

Acción del jugador: "${action}"`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input,
      system_instruction: GM_SYSTEM_INSTRUCTION,
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: GM_SCHEMA,
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'El Game Master no devolvió respuesta.' });
      return;
    }

    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const validZones = ['Playa', 'Selva interior', 'Acantilado', 'Cueva', 'Manglar', 'Campamento'];
    const validWeather = ['Soleado', 'Lluvia tropical', 'Tormenta', 'Niebla'];
    const validOutcomes = ['exito_limpio', 'exito_con_costo', 'fallo', 'imposible'];

    const clampedInt = (v: unknown, min: number, max: number, fb = 0) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fb;
    };

    const rawEsc = (parsed.escapeDelta as Record<string, unknown>) ?? {};
    const escapedBy = ['radio', 'balsa', 'baliza'].includes(String(parsed.escapedBy))
      ? String(parsed.escapedBy)
      : null;

    res.json({
      narrative: typeof parsed.narrative === 'string' ? parsed.narrative : 'El viento agita la espesura sin darte tregua.',
      outcome: validOutcomes.includes(String(parsed.outcome)) ? String(parsed.outcome) : 'exito_con_costo',
      outcomeNote: typeof parsed.outcomeNote === 'string' ? parsed.outcomeNote.slice(0, 110) : '',
      minutesPassed: clampedInt(parsed.minutesPassed, 10, 240, 35),
      zone: validZones.includes(String(parsed.zone)) ? String(parsed.zone) : state.zone,
      weather: validWeather.includes(String(parsed.weather)) ? String(parsed.weather) : state.weather,
      healthDelta: clampedInt(parsed.healthDelta, -40, 35, 0),
      energyDelta: clampedInt(parsed.energyDelta, -45, 55, 0),
      hungerDelta: clampedInt(parsed.hungerDelta, -30, 50, 0),
      thirstDelta: clampedInt(parsed.thirstDelta, -30, 55, 0),
      sanityDelta: clampedInt(parsed.sanityDelta, -30, 35, 0),
      addInjuries: Array.isArray(parsed.addInjuries) ? parsed.addInjuries.slice(0, 3).map(String) : [],
      removeInjuries: Array.isArray(parsed.removeInjuries) ? parsed.removeInjuries.slice(0, 3).map(String) : [],
      itemMutations: Array.isArray(parsed.itemMutations) ? parsed.itemMutations.slice(0, 8) : [],
      setCampfire: typeof parsed.setCampfire === 'boolean' ? parsed.setCampfire : undefined,
      setShelter: typeof parsed.setShelter === 'boolean' ? parsed.setShelter : undefined,
      setBackpack: typeof parsed.setBackpack === 'boolean' ? parsed.setBackpack : undefined,
      setRadioFound: typeof parsed.setRadioFound === 'boolean' ? parsed.setRadioFound : undefined,
      escapeDelta: {
        radio: clampedInt(rawEsc.radio, 0, 1, 0),
        balsa: clampedInt(rawEsc.balsa, 0, 1, 0),
        baliza: clampedInt(rawEsc.baliza, 0, 1, 0),
      },
      activeThreat:
        typeof parsed.activeThreat === 'string' && parsed.activeThreat.trim()
          ? parsed.activeThreat.trim().slice(0, 60)
          : null,
      escapedBy,
      options:
        Array.isArray(parsed.options) && parsed.options.length > 0
          ? parsed.options.slice(0, 4).map(String)
          : ['Explorar la zona con cuidado', 'Buscar comida y agua dulce', 'Regresar al Campamento'],
      logSummary:
        typeof parsed.logSummary === 'string'
          ? parsed.logSummary.slice(0, 120)
          : 'Turno resuelto en Isla Cuervo.',
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error interno';
    console.error('Error en /api/gm-turn:', msg);
    res.status(502).json({ error: 'No se pudo contactar al Game Master IA.' });
  }
});

async function start() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Isla Cuervo server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start Isla Cuervo server:', err);
  process.exit(1);
});
