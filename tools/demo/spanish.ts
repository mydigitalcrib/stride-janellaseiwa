// Datos de ejemplo en español. Todas las marcas, cifras, fechas, tendencias y comentarios son INVENTADOS.
import { day, monthEnd, monthStart, thisMonth, week } from './dates.ts';
import { idsFor, type Who } from './who.ts';

export function spanish(who: Who) {
  const id = idsFor(who.slug);
  const [one, two] = who.people.map((p) => p.name);
  const sample = (slug: string, label = 'Fuente de ejemplo') => ({ label, url: `https://example.com/ejemplo/${slug}`, checkedOn: week().end });

  const snapshot = {
    contract: 'byb.snapshot/1',
    creator: {
      slug: who.slug, display_name: who.display_name, greeting_name: who.greeting_name, handle: who.handle, language: 'es', timezone: who.timezone, theme: who.theme,
      profile: { ...who.profile, pillars: ['Dos culturas', 'Comida', 'En pareja', 'Viajes'] },
      manager_note: 'Las marcas de comida están respondiendo rápido. Después de fiestas me concentro en viajes, que abren presupuesto en febrero.', manager_note_on: day(-2),
    },
    brands: [
      { id: id(1), brand_name: 'Haneul Noodles', category: 'Comida', source: 'manager', status: 'in_progress', first_contact_on: day(-45), latest_activity_on: day(-3), next_step: 'Esperando los comentarios de la marca al primer corte.', deliverables: '2 Reels y 1 TikTok', budget_amount: 3200, budget_currency: 'USD', timeline: 'Hasta mediados de enero', public_note: 'Les encantó la batalla de rimas. Quieren repetirla con cocina.',
        events: [{ happened_on: day(-45), kind: 'pitched' }, { happened_on: day(-38), kind: 'interested' }, { happened_on: day(-30), kind: 'negotiating' }, { happened_on: thisMonth(2), kind: 'confirmed' }, { happened_on: day(-3), kind: 'in_progress', note: 'Primer corte enviado a la marca.' }] },
      { id: id(2), brand_name: 'Viajera Maletas', category: 'Viajes', source: 'manager', status: 'negotiating', first_contact_on: thisMonth(1), latest_activity_on: day(-1), next_step: 'Cierro las fechas esta semana y les paso el brief.', deliverables: '1 Reel y 4 historias', budget_amount: 2400, budget_currency: 'USD', timeline: 'Febrero', events: [{ happened_on: thisMonth(1), kind: 'pitched' }, { happened_on: thisMonth(7), kind: 'replied' }, { happened_on: day(-1), kind: 'negotiating' }] },
      { id: id(3), brand_name: 'Tandem Idiomas', category: 'Tecnología', source: 'brand', status: 'awaiting_approval', first_contact_on: thisMonth(9), latest_activity_on: day(-1), next_step: 'Miren la propuesta y díganme qué piensan.', budget_amount: 2000, budget_currency: 'USD', events: [{ happened_on: thisMonth(9), kind: 'inbound' }, { happened_on: day(-1), kind: 'awaiting_approval' }] },
      { id: id(4), brand_name: 'Casa Mango', category: 'Comida', source: 'manager', status: 'follow_up_sent', first_contact_on: thisMonth(3), latest_activity_on: thisMonth(10), events: [{ happened_on: thisMonth(3), kind: 'pitched' }, { happened_on: thisMonth(10), kind: 'follow_up' }] },
      { id: id(5), brand_name: 'Luna Conejo Juguetes', category: 'Familia', source: 'manager', status: 'pitched', first_contact_on: thisMonth(11), latest_activity_on: thisMonth(11), events: [{ happened_on: thisMonth(11), kind: 'pitched' }] },
      { id: id(6), brand_name: 'Dulce Norte', category: 'Comida', source: 'creator', status: 'pitched', first_contact_on: thisMonth(12), latest_activity_on: thisMonth(12), public_note: 'La pidieron ustedes en la última reunión.', events: [{ happened_on: thisMonth(12), kind: 'pitched' }] },
      { id: id(7), brand_name: 'Una aerolínea', name_hidden: true, category: 'Viajes', source: 'agency', status: 'interested', first_contact_on: thisMonth(4), latest_activity_on: day(-5), next_step: 'Les digo el nombre en cuanto me dejen.', events: [{ happened_on: thisMonth(4), kind: 'inbound' }, { happened_on: day(-5), kind: 'interested' }] },
      { id: id(8), brand_name: 'Kimbap Club', category: 'Comida', source: 'manager', status: 'declined', first_contact_on: day(-34), latest_activity_on: day(-18), public_note: 'Ya tienen cubierto el primer trimestre.', events: [{ happened_on: day(-34), kind: 'pitched' }, { happened_on: day(-18), kind: 'declined' }] },
    ],
    opportunities: [
      { id: id(101), brand_name: 'Tandem Idiomas', title: 'Traducir a la suegra', overview: 'Una app de idiomas quiere un video donde cada uno intente hablar con la familia del otro usando solo la app.', compensation_amount: 2000, compensation_currency: 'USD', deliverables: '1 Reel (hasta 60 segundos)\n2 historias con enlace', usage_rights: 'Orgánico, 6 meses. Si quieren anuncios, se paga aparte.', exclusivity: 'Apps de idiomas, 2 meses', campaign_dates: 'Grabar a finales de enero', decide_by: day(5), brief: 'La broma siempre es sobre ustedes dos, nunca sobre un país. Tiene que verse la app en pantalla al menos una vez.', recommendation: 'Me gusta para ustedes: es su humor de siempre y la exclusividad es corta. Yo pediría un poco más por la exclusividad.', status: 'open' },
    ],
    goals: [
      { id: id(201), month: monthStart(), owner: 'manager', title: 'Contactar marcas que encajen', metric: 'brands_contacted', target: 8, position: 1 },
      { id: id(202), month: monthStart(), owner: 'manager', title: 'Nuevas oportunidades recibidas', metric: 'opportunities', target: 2, position: 2 },
      { id: id(203), month: monthStart(), owner: 'manager', title: 'Actualizar el media kit con los datos nuevos', status: 'done', progress: 1, position: 3 },
      { id: id(211), month: monthStart(), owner: 'creator', title: 'Grabar dos episodios de la batalla de rimas', target: 2, progress: 1, position: 1 },
      { id: id(212), month: monthStart(), owner: 'creator', title: 'Mandarme las estadísticas de diciembre', due_on: monthEnd(), position: 2 },
    ],
    months: [],
    meetings: [
      { id: id(301), title: 'Reunión de estrategia', starts_at: `${day(9)}T18:00:00Z`, minutes: 45, status: 'confirmed', agenda: ['Primer corte de Haneul Noodles', 'Viajes en febrero', 'Qué serie repetimos'] },
      { id: id(302), title: 'Reunión de estrategia', starts_at: `${day(-6)}T18:00:00Z`, minutes: 45, status: 'done', agenda: ['Resultados de noviembre'], notes: 'La batalla de rimas funciona mejor cuando pierde ' + two + '.\n\nPrimero comida, después viajes.' },
    ],
    actions: [
      { id: id(401), meeting_id: id(302), owner: 'creator', title: 'Elegir el plato del próximo episodio', due_on: day(4), position: 1 },
      { id: id(402), meeting_id: id(302), owner: 'manager', title: 'Escribir a tres marcas de viajes', done_at: `${day(-2)}T12:00:00Z`, position: 2 },
    ],
    documents: who.documents.map((d, i) => ({ id: id(501 + i), ...d, position: i + 1 })),
  };

  const base = (type: string, period: { start: string; end: string }) => ({ schema: 'byb.trend-report/1', creator: who.slug, type, language: 'es', period, version: 1, createdBy: 'claude', figuresChecked: true });
  const rimas = { key: 'batalla-de-rimas', kind: 'trend', nature: 'observed', name: 'La batalla que termina en otro idioma', description: 'Dos personas compiten y la última frase cambia de idioma sin avisar.', platforms: ['Instagram', 'TikTok'], category: 'Humor', pillar: 'Dos culturas', whyItMatters: 'La gente vuelve a verlo para entender el final, y eso alarga el tiempo de visualización.', whyItFits: 'Lo hacen todos los días en la cocina. Solo falta grabarlo.', hook: 'Quien pierda lava los platos.', execution: ['Tres rimas cada uno, sin guion.', 'La última, en el otro idioma.', 'Corten justo en la cara de ' + one + '.'], adaptation: 'Que el premio cambie en cada episodio: así es una serie.', commercial: 'Sirve para comida, juegos y todo lo que se pueda ganar.', brandCategories: ['Comida', 'Juegos'], maturity: 'growing', window: { from: day(1), to: day(20) }, sources: [sample('rimas', 'Batalla de ejemplo')] };
  const mesa = { key: 'mesa-de-dos-paises', kind: 'trend', nature: 'observed', name: 'La mesa de dos países', description: 'Una cena de fiestas con un plato de cada lado y una regla absurda.', platforms: ['Instagram', 'YouTube'], category: 'Comida', pillar: 'Comida', whyItMatters: 'Los videos de cenas suben cada diciembre en esta muestra.', whyItFits: 'Es su Navidad de verdad.', hook: 'Un plato tuyo, uno mío y uno que nadie pidió.', execution: ['Presenten cada plato en una frase.', 'Pongan la regla.', 'Terminen con quién repitió.'], commercial: 'Marcas de comida y de cocina.', brandCategories: ['Comida', 'Cocina'], maturity: 'peak', window: { from: day(0), to: day(12) }, sources: [sample('mesa', 'Cena de ejemplo')] };
  const ideas = [
    { key: 'misterio-de-los-snacks', kind: 'idea', nature: 'suggestion', name: 'El misterio de los snacks', description: 'Alguien se comió los snacks. Se investiga como un documental.', platforms: ['TikTok', 'Instagram'], category: 'Humor', pillar: 'En pareja', hook: 'Anoche había cuatro. Hoy hay uno.', execution: ['Entrevista a cada sospechoso.', 'Una prueba ridícula.', 'El culpable, comiendo.'], format: 'Reel', effort: 'Fácil', brandCategories: ['Snacks'] },
    { key: 'suegra-traductora', kind: 'idea', nature: 'suggestion', name: 'Traducir a la suegra', description: 'Una llamada donde cada uno traduce como quiere.', platforms: ['Instagram'], category: 'Humor', pillar: 'Dos culturas', hook: 'Ella dijo una cosa. Yo traduje otra.', execution: ['Pidan permiso antes.', 'Subtítulos con las dos versiones.', 'La risa final, sin cortar.'], format: 'Reel', effort: 'Fácil', caution: 'La broma es sobre ustedes dos, nunca sobre un país.', brandCategories: ['Idiomas', 'Telefonía'] },
    { key: 'maleta-de-los-dos', kind: 'idea', nature: 'suggestion', name: 'Una maleta para dos', description: 'Hacer una sola maleta entre los dos, con tiempo límite.', platforms: ['Instagram', 'YouTube'], category: 'Viajes', pillar: 'Viajes', hook: 'Una maleta. Dos personas. Diez minutos.', execution: ['Reloj en pantalla.', 'Cada uno saca una cosa del otro.', 'Ciérrenla sentados encima.'], format: 'Mini-vlog', effort: 'Un poco más', brandCategories: ['Viajes', 'Maletas'] },
  ];
  const reports = [
    { ...base('weekly', week(1)), title: 'Una mesa, dos países', summary: 'La semana de las cenas largas. Un plato de cada lado, una regla absurda y nadie gana de verdad.', research: { from: week(1).start, to: week(1).end, checkedOn: day(1, week(1).end) }, items: [mesa, ideas[0]], limits: ['Reporte de ejemplo con datos inventados.'] },
    { ...base('weekly', week(0)), title: 'Que gane el que pierda', subtitle: 'Rimas, snacks y una maleta demasiado pequeña', summary: 'Esta semana funcionan las competencias pequeñas: rápidas, un poco injustas y con premio doméstico. Dos tendencias y tres ideas para grabar en casa.', research: { from: week(0).start, to: week(0).end, checkedOn: day(1, week(0).end) },
      highlights: [{ title: 'El final cambia de idioma', body: 'Es el momento que la gente vuelve a ver.' }, { title: 'Las cenas todavía sirven', body: 'Quedan unos días de mesa larga.' }],
      items: [rimas, mesa, ...ideas], audience: [{ text: '¿Quién cocina de verdad en esa casa?' }, { text: 'Otra batalla, pero que pierda ' + two + '.' }], sections: [{ title: 'El reto de la semana', paragraphs: ['Una competencia de menos de un minuto, con algo que ya tengan en la cocina.'] }], limits: ['Reporte de ejemplo. No se usan cifras reales.'] },
    { ...base('monthly', { start: monthStart(1), end: monthEnd(1) }), title: 'Lo que viene en el mes nuevo', summary: 'Una mirada hacia adelante, no una promesa. Lo que esperamos y qué tan seguros estamos.', research: { from: day(-10), to: day(-3), checkedOn: day(-3) },
      items: [
        { key: 'empezar-el-ano', kind: 'trend', nature: 'prediction', name: 'Empezar el año en dos países', description: 'La previa: la comida, la ropa y la llamada a la familia.', platforms: ['Instagram', 'TikTok'], category: 'Familia', pillar: 'Dos culturas', whyItFits: 'Es una fecha suya y poca gente la cuenta en español.', hook: 'Cómo explico esta fiesta en mi casa.', maturity: 'emerging', confidence: 'high', brandCategories: ['Comida', 'Ropa'] },
        { key: 'viajes-cortos', kind: 'trend', nature: 'prediction', name: 'Viajes de un día', description: 'Salidas cortas contadas como si fueran grandes viajes.', platforms: ['YouTube', 'Instagram'], category: 'Viajes', pillar: 'Viajes', hook: 'Volvimos antes de la cena.', maturity: 'growing', confidence: 'medium', brandCategories: ['Viajes', 'Transporte'] },
      ], limits: ['Una previsión es una suposición cuidadosa. Contenido de ejemplo.'] },
  ];
  const activity = { states: [['batalla-de-rimas', 0, 'planning'], ['misterio-de-los-snacks', 0, 'filmed']] as [string, number, string][], comment: ['idea', 'batalla-de-rimas', '¿Y si el próximo lo juzga la mamá de ' + one + '?'] as const };
  return { people: who.people, snapshot, reports, activity };
}
