// Configuració de l'examen. Quan el professor desplegui l'Apps Script, enganxa aquí l'URL que acaba en /exec.
export const CONFIG = {
  api: 'https://script.google.com/macros/s/AKfycbxVG34LC3GgUToCBMsOiYp2dTwy43Hg01nCLtIAZIzNw8_lipFzOULWTwZE3lbgrZRZ/exec',
  exam: {
    centre: 'Institut FP Sanitària Vall d’Hebron (ISVH)',
    cycle: { ca: 'CFGS Anatomia Patològica i Citodiagnòstic', es: 'CFGS Anatomía Patológica y Citodiagnóstico' },
    module: { ca: 'MO1 Anatomia humana', es: 'MO1 Anatomía humana' },
    group: 'AP-3L',
    unit: { ca: 'El sistema limfàtic', es: 'El sistema linfático' },
    title: { ca: 'Prova d’avaluació · El sistema limfàtic', es: 'Prueba de evaluación · El sistema linfático' },
    date: '09/12/2026',
    minutes: 50,
    warnMinutes: 5,
  },
  author: { name: 'Rubén Vallejo Sáez', school: 'ISVH', email: 'ruben.vallejo@isvh.cat' },
  beatSeconds: 20,
  emailDomain: 'isvh.cat',
};

// Només en proves locals (localhost) es pot indicar un altre servidor amb ?api=/exec
try {
  const q = new URLSearchParams(location.search).get('api');
  if (q && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) CONFIG.api = q;
} catch { /* sense finestra */ }
