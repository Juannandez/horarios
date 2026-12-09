// Ficha de un escenario: su descripción, los turnos con sus horas y el ciclo de semanas de cada grupo.
// La usan «Escenarios y versiones» (al desplegar cada fila) y «Nuevo horario» (para partir de un cuadrante guardado).
import { esc, fmtNum, estiloTurno, DIAS_CORTOS } from './nucleo.js';

const minutos = (x) => { const r = /^(\d{1,2}):(\d{2})$/.exec(x || ''); return r ? Number(r[1]) * 60 + Number(r[2]) : null; };
const FRANJAS = { manana: 'Mañana', tarde: 'Tarde', noche: 'Noche', partido: 'Partido', libre: 'Libre' };

// Duración de un turno en horas (la noche que pasa de medianoche cuenta hasta el día siguiente).
export function duracionTurno(t) {
  const tramo = (a, b) => { const i = minutos(a), f = minutos(b); if (i == null || f == null) return 0; return (f > i ? f - i : f + 1440 - i) / 60; };
  return tramo(t.inicio, t.fin) + (t.inicio2 && t.fin2 ? tramo(t.inicio2, t.fin2) : 0);
}
const trabaja = (t) => t && t.trabaja !== false && t.franja !== 'libre' && !!t.inicio;
const fmtHoras = (h) => { const hh = Math.floor(h), mm = Math.round((h - hh) * 60); return mm ? `${hh} h ${mm}` : `${hh} h`; };
const horario = (t) => `${t.inicio}-${t.fin}${t.inicio2 && t.fin2 ? ` y ${t.inicio2}-${t.fin2}` : ''}`;
const lista = (p) => (Array.isArray(p) ? p : []);

// Turnos que de verdad usa el escenario: los de los patrones de sus grupos (y los que trabajan aunque no salgan).
function turnosUsados(cfg) {
  const usados = new Set();
  for (const g of cfg.grupos || []) for (const k of [...lista(g.patron), ...lista(g.patronSinNoches)]) usados.add(k);
  return (cfg.turnos || []).filter(t => trabaja(t) && (usados.has(t.codigo) || !usados.size));
}

// Cifras de un grupo a partir de su patrón: semanas del ciclo, días de trabajo, noches y fines de semana trabajados.
function cifrasGrupo(g, turnos) {
  const p = lista(g.patron), porCodigo = new Map(turnos.map(t => [t.codigo, t]));
  const semanas = Math.ceil(p.length / 7) || 0;
  let dias = 0, noches = 0, horas = 0, fines = 0;
  for (let i = 0; i < p.length; i++) {
    const t = porCodigo.get(p[i]);
    if (!trabaja(t)) continue;
    dias++; horas += duracionTurno(t);
    if (t.franja === 'noche') noches++;
  }
  for (let s = 0; s < semanas; s++) if ([5, 6].some(d => trabaja(porCodigo.get(p[s * 7 + d])))) fines++;
  return { semanas, dias, noches, horas, fines };
}

function cicloHtml(g, turnos) {
  const p = lista(g.patron), porCod = new Map(turnos.map(t => [t.codigo, t]));
  if (!p.some(k => trabaja(porCod.get(k)))) return '<p class="tenue">Este grupo no tiene patrón fijo: el cuadrante lo reparte según las reglas.</p>';
  const porCodigo = new Map(turnos.map(t => [t.codigo, t]));
  const filas = [];
  for (let s = 0; s * 7 < p.length; s++) {
    filas.push(`<tr><th scope="row">${s + 1}</th>${DIAS_CORTOS.map((_, d) => {
      const k = p[s * 7 + d]; if (k == null) return '<td></td>';
      const t = porCodigo.get(k);
      return `<td><span class="muestra" ${t ? `style="${estiloTurno({ ...t, trabaja: trabaja(t) })}"` : ''} title="${esc(t ? `${t.nombre}${trabaja(t) ? ` · ${horario(t)}` : ''}` : k)}">${esc(trabaja(t) ? k : '·')}</span></td>`;
    }).join('')}</tr>`);
  }
  return `<div class="tabla-caja ficha-ciclo"><table class="tabla-lista"><thead><tr><th scope="col">Semana</th>${DIAS_CORTOS.map(d => `<th scope="col">${d}</th>`).join('')}</tr></thead><tbody>${filas.join('')}</tbody></table></div>`;
}

// HTML de la ficha. «e» es un escenario { nombre, nota, cfg }.
export function fichaEscenario(e) {
  const cfg = e.cfg || {}, todos = cfg.turnos || [], turnos = turnosUsados(cfg);
  const grupos = (cfg.grupos || []).filter(g => Number(g.personas) > 0);
  const personas = grupos.reduce((n, g) => n + (Number(g.personas) || 0), 0);
  return `<div class="ficha-escenario">
    <p>${e.nota ? esc(e.nota) : '<span class="tenue">Sin descripción. Añádela con «Renombrar».</span>'}</p>
    <p class="tenue">${esc(cfg.titulo || '')}${cfg.anio ? ` · ${esc(cfg.anio)}` : ''} · ${fmtNum(personas)} personas en ${fmtNum(grupos.length)} grupos</p>
    <h3>Turnos</h3>
    <div class="tabla-caja" style="max-height:none"><table class="tabla-lista"><thead><tr><th scope="col">Turno</th><th scope="col">Nombre</th><th scope="col">Franja</th><th scope="col">Horario</th><th scope="col" class="num">Horas</th></tr></thead><tbody>
      ${turnos.map(t => `<tr><td><span class="muestra" style="${estiloTurno({ ...t, trabaja: true })}">${esc(t.codigo)}</span></td><td>${esc(t.nombre)}</td><td>${esc(FRANJAS[t.franja] || t.franja || '')}</td><td>${esc(horario(t))}</td><td class="num">${esc(fmtHoras(duracionTurno(t)))}</td></tr>`).join('')
        || '<tr><td colspan="5" class="tenue">Sin turnos de trabajo.</td></tr>'}
    </tbody></table></div>
    <h3>Grupos y ciclo</h3>
    ${grupos.map(g => { const c = cifrasGrupo(g, todos); return `<details><summary>${esc(g.nombre)} · ${fmtNum(g.personas)} personas${c.dias ? ` · ciclo de ${fmtNum(c.semanas)} ${c.semanas === 1 ? 'semana' : 'semanas'}: ${fmtNum(c.dias)} días de trabajo, ${fmtNum(c.noches)} noches y ${fmtNum(c.fines)} fines de semana trabajados` : ''}</summary>
      ${cicloHtml(g, todos)}${lista(g.patronSinNoches).length ? `<p class="tenue">Quien no hace noches sigue este otro ciclo:</p>${cicloHtml({ patron: g.patronSinNoches }, todos)}` : ''}</details>`; }).join('')}
  </div>`;
}
