"use client";
import FactoRHLogo from "@/components/factorh-logo";
import {useState} from "react";
import {makeCsv,participation,ranked,tier,validPercent,weighted,type Item,type SpecialAggregate} from "@/lib/clima/special-report-metrics";
export type {SpecialAggregate} from "@/lib/clima/special-report-metrics";
const fmt=(x:number|null|undefined)=>validPercent(x)?x.toLocaleString("es-MX",{minimumFractionDigits:1,maximumFractionDigits:1}):"—";
const pct=(x:number|null|undefined)=>validPercent(x)?fmt(x)+"%":"—";
const section="mt-9 print:mt-4";
const title="text-xl font-black tracking-tight text-slate-900";
const card="rounded-xl border border-slate-200 bg-white p-4";
const safeRows=(x:Item[])=>ranked(x);
const suggestions:Record<string,string>={
 "Estructura y rumbo organizacional":"Alinear prioridades, definir responsabilidades y revisar la comunicación de cambios.",
 "Liderazgo y supervisión":"Validar prácticas de supervisión y diseñar rutinas de retroalimentación y coordinación.",
 "Reconocimiento y recompensa":"Revisar criterios de reconocimiento, equidad y oportunidades de crecimiento.",
 "Reto y oportunidad de desarrollo":"Identificar necesidades de capacitación y establecer rutas de desarrollo por puesto.",
 "Sentido de pertenencia":"Fortalecer la participación, la comunicación de logros y la integración.",
 "Servicio y condiciones de trabajo":"Revisar recursos, procesos y condiciones que dificultan el trabajo diario."
};
function MiniBar({value}:{value:number|null}){const t=tier(value);return <div className="h-2.5 overflow-hidden rounded-full bg-slate-100" style={{printColorAdjust:"exact"}}><div className="h-full rounded-full" style={{width:(validPercent(value)?value:0)+"%",backgroundColor:t.color,printColorAdjust:"exact"}}/></div>}
function Flag({value}:{value:number|null}){const t=tier(value);return <span className="inline-block rounded px-2 py-1 text-[11px] font-bold" style={{color:t.color,backgroundColor:t.bg,printColorAdjust:"exact"}}>{t.label}</span>}
function RankTable({rows}:{rows:Item[]}){return <div className="divide-y divide-slate-200">{rows.map(i=><div key={i.position} className="grid break-inside-avoid grid-cols-[1fr_auto] gap-3 py-2"><div><p className="text-[11px] font-medium text-slate-500">{i.rubric} · {i.attribute}</p><p className="mt-1 text-sm leading-snug">{i.position}. {i.prompt}</p></div><div className="self-center text-right"><p className="text-base font-black tabular-nums">{pct(i.favorability)}</p><p className="text-[10px] text-slate-500">n={i.answered}</p></div></div>)}</div>}
export default function ArrendamasReport({data,demo}:{data:SpecialAggregate;demo:boolean}){
 const [annex,setAnnex]=useState(false);
 if(data.suppressed||(!demo&&data.completed<5))return <article className="mx-auto max-w-3xl bg-white p-8"><h1 className={title}>Reporte protegido</h1><p className="mt-2">No hay suficientes encuestas reales completas para publicar resultados.</p></article>;
 const items=data.items||[];
 const overall=weighted(items,"favorability"),index=weighted(items,"score"),rate=participation(data.completed,data.authorized);
 const rubrics=(data.rubrics||[]).map(r=>({...r,fav:weighted(items.filter(i=>i.rubric===r.name),"favorability")})).sort((a,b)=>(b.fav??-1)-(a.fav??-1));
 const distinct=rubrics.filter(r=>r.fav!==null);
 const high=distinct.slice(0,2),low=[...distinct].reverse().slice(0,2);
 const rnk=safeRows(items),top=rnk.slice(0,10),bottom=[...rnk].reverse().slice(0,10);
 const attributes=(data.attributes||[]).map(a=>({...a,fav:weighted(items.filter(i=>i.rubric===a.rubric&&i.attribute===a.name),"favorability")}));
 const date=data.closedAt&&!Number.isNaN(Date.parse(data.closedAt))?new Intl.DateTimeFormat("es-MX",{dateStyle:"long",timeZone:"America/Mexico_City"}).format(new Date(data.closedAt)):null;
 const download=()=>{const a=document.createElement("a");const url=URL.createObjectURL(new Blob([makeCsv(items)],{type:"text/csv;charset=utf-8"}));a.href=url;a.download=(demo?"DEMO_":"")+"Arrendamas_clima_2026_anexo.csv";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 return <article className="mx-auto max-w-5xl bg-white p-5 text-slate-800 shadow-md sm:p-10 print:max-w-none print:overflow-visible print:p-0 print:shadow-none">
  <header className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-orange-500 pb-5"><FactoRHLogo className="h-11 w-auto"/><div className="text-right"><p className="text-xl font-black">Arrendamás</p><p className="text-xs font-semibold text-slate-500">Clima organizacional 2026 · Confidencial</p></div></header>
  {demo&&<p className="mt-4 rounded border-2 border-orange-500 bg-orange-50 p-3 text-center text-xs font-black text-orange-900 print-color-adjust-exact">DEMONSTRACIÓN · RESULTADOS SIMULADOS · NO CORRESPONDEN A ARRENDAMÁS</p>}
  <div className="no-print mt-4 flex flex-wrap gap-3"><button type="button" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-bold text-white" onClick={()=>window.print()}>Imprimir / guardar PDF</button><button type="button" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold" onClick={download}>Exportar anexo CSV</button><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={annex} onChange={e=>setAnnex(e.target.checked)}/> Incluir anexo de afirmaciones</label></div>
  <section className="mt-6 rounded-xl bg-slate-900 p-6 text-white" style={{printColorAdjust:"exact"}}>
   <p className="text-xs font-bold uppercase tracking-wider text-orange-300">Diagnóstico ejecutivo</p><h1 className="mt-2 text-3xl font-black">Resultados de clima laboral</h1><p className="mt-2 text-sm text-slate-200">6 rubros · 24 atributos · 111 afirmaciones y 3 preguntas abiertas</p>
   <p className="mt-3 text-xs text-slate-300">{demo?"Ejemplo de cierre":date?"Cierre registrado: "+date:"Fecha de cierre no disponible"}</p>
  </section>
  <section className={section}>
   <h2 className={title}>Resumen ejecutivo</h2>
   <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
    <div className={card}><p className="text-xs font-semibold text-slate-500">Favorabilidad global</p><p className="mt-2 text-3xl font-black text-orange-700">{pct(overall)}</p><p className="mt-1 text-xs text-slate-500">Respuestas 4 y 5</p></div>
    <div className={card}><p className="text-xs font-semibold text-slate-500">Índice descriptivo</p><p className="mt-2 text-3xl font-black">{fmt(index)}</p><p className="mt-1 text-xs text-slate-500">Escala 0 a 100</p></div>
    <div className={card}><p className="text-xs font-semibold text-slate-500">Participación</p><p className="mt-2 text-3xl font-black">{pct(rate)}</p><p className="mt-1 text-xs text-slate-500">{data.completed} de {data.authorized??"—"} autorizados</p></div>
    <div className={card}><p className="text-xs font-semibold text-slate-500">Encuestas válidas</p><p className="mt-2 text-3xl font-black">{data.completed}</p><p className="mt-1 text-xs text-slate-500">Sin pruebas ni pendientes</p></div>
   </div>
   {rate===null&&<p className="mt-3 text-xs text-amber-800">No se muestra la tasa hasta confirmar el universo autorizado y su consistencia con las encuestas completas.</p>}
   <div className="mt-4 grid gap-3 sm:grid-cols-2">
    <div className={card}><h3 className="font-black text-slate-900">Resultados relativamente más favorables</h3>{high.map(r=><p key={r.name} className="mt-2 text-sm">{r.name} <strong>{pct(r.fav)}</strong></p>)}</div>
    <div className={card}><h3 className="font-black text-slate-900">Temas para profundizar</h3>{low.map(r=><p key={r.name} className="mt-2 text-sm">{r.name} <strong>{pct(r.fav)}</strong></p>)}</div>
   </div>
   <p className="mt-3 text-xs leading-relaxed text-slate-600">Las diferencias reflejan percepciones de las personas que respondieron. No prueban causas ni predicen resultados de negocio. Los datos externos no son comparables sin una metodología equivalente.</p>
  </section>
  <section className={section+" print:break-before-page"}>
   <h2 className={title}>Resultados por rubro</h2>
   <p className="mt-2 text-sm text-slate-600">Ordenados por favorabilidad; el índice se conserva como medida descriptiva independiente.</p>
   <div className="mt-4 space-y-3">{rubrics.map(r=><div className="break-inside-avoid rounded-lg border border-slate-200 p-3" key={r.name}><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-bold">{r.name}</p><div className="flex items-center gap-2"><span className="text-xs text-slate-500">Índice {fmt(r.score)}</span><strong className="tabular-nums">{pct(r.fav)}</strong><Flag value={r.fav}/></div></div><MiniBar value={r.fav}/></div>)}</div>
   <div className="mt-4 flex flex-wrap gap-2">{[90,80,70,60].map(v=><Flag key={v} value={v}/>)}</div><p className="mt-2 text-xs text-slate-600">Criterios internos propuestos: 85–100% fortaleza, 75–&lt;85% favorable, 65–&lt;75% atención, 0–&lt;65% prioritario. No son baremos de mercado.</p>
  </section>
  <section className={section+" print:break-before-page"}><h2 className={title}>Mapa de atributos</h2><p className="mt-2 text-sm text-slate-600">Favorabilidad por atributo agrupada según el cuestionario del cliente.</p>
   <div className="mt-4 grid gap-3 sm:grid-cols-2 print:grid-cols-2">{rubrics.map(r=><div key={r.name} className="break-inside-avoid rounded-lg border border-slate-200 p-3"><h3 className="mb-2 text-sm font-black">{r.name}</h3>{attributes.filter(a=>a.rubric===r.name).sort((a,b)=>(b.fav??-1)-(a.fav??-1)).map(a=><div key={a.name} className="grid grid-cols-[1fr_auto] items-center gap-2 border-t border-slate-100 py-1.5"><span className="text-xs">{a.name}</span><span className="rounded px-2 py-1 text-xs font-black tabular-nums" style={{backgroundColor:tier(a.fav).bg,color:tier(a.fav).color,printColorAdjust:"exact"}}>{pct(a.fav)}</span></div>)}</div>)}</div>
  </section>
  <section className={section+" print:break-before-page"}><h2 className={title}>Diez afirmaciones con mayor favorabilidad</h2><p className="mt-2 text-xs text-slate-500">Orden descriptivo; los empates se ordenan por número de pregunta.</p><div className="mt-3"><RankTable rows={top}/></div></section>
  <section className={section+" print:break-before-page"}><h2 className={title}>Diez afirmaciones con menor favorabilidad</h2><p className="mt-2 text-xs text-slate-500">Puntos de partida para validar oportunidades; no constituyen conclusiones causales.</p><div className="mt-3"><RankTable rows={bottom}/></div></section>
  <section className={section+" print:break-before-page"}><h2 className={title}>Comentarios abiertos y agenda de intervención</h2>
   <div className="mt-4 rounded-lg border border-slate-200 p-4"><h3 className="font-bold">Análisis cualitativo</h3><p className="mt-2 text-sm text-slate-600">La lectura temática requiere revisión confidencial separada por FactorRH. No se muestran comentarios textuales, datos individuales ni conteos de denuncias. Los señalamientos delicados se atienden por el canal autorizado.</p></div>
   <h3 className="mt-5 font-bold">Propuesta preliminar de trabajo 2027</h3><p className="mt-2 text-xs text-slate-600">Sugerencias por rubro con menor favorabilidad. Definir acciones y responsables tras validar causas con Dirección.</p>
   {low.map((r,i)=><div key={r.name} className="mt-3 break-inside-avoid rounded-lg border border-slate-200 p-3"><div className="flex flex-wrap justify-between gap-2"><strong className="text-sm">{i+1}. {r.name} · {pct(r.fav)}</strong><Flag value={r.fav}/></div><p className="mt-2 text-sm">{suggestions[r.name]||"Realizar una sesión de validación y definir acciones concretas con el área responsable."}</p><p className="mt-2 text-xs text-slate-500">Enero: validar prioridades · Febrero–marzo: ejecutar y medir · Responsable: por acordar</p></div>)}
   <h3 className="mt-5 font-bold">Metodología y confidencialidad</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5 text-slate-600"><li>Datos reales completos, agregados y no identificados; excluye ligas de prueba y respuestas pendientes según el agregado autorizado.</li><li>Favorabilidad global, rubros y atributos: promedio de los porcentajes de respuestas 4 y 5 por afirmación, ponderado por respuestas válidas. Puede haber pequeñas diferencias por redondeo.</li><li>Índice descriptivo: promedio ponderado de los índices 0–100 de las afirmaciones, sin modificar el cálculo original del sistema.</li><li>Participación: completas / universo autorizado; no usa capacidad de ligas ni población inicial como denominador.</li><li>Sin cortes departamentales por ausencia de agregados verificados. Los resultados no equivalen a una certificación, evaluación clínica o NOM-035.</li></ul>
  </section>
  {annex&&<section className={section+" print:break-before-page"}><h2 className={title}>Anexo técnico · detalle por afirmación</h2><div className="mt-3 divide-y divide-slate-200">{items.map(i=><div className="grid break-inside-avoid grid-cols-[1fr_auto] gap-3 py-2" key={i.position}><div><p className="text-xs text-slate-500">{i.rubric} · {i.attribute}</p><p className="text-sm">{i.position}. {i.prompt}</p></div><div className="text-right text-xs"><strong>{pct(i.favorability)}</strong><p>Índice {fmt(i.score)} · n={i.answered}</p></div></div>)}</div></section>}
  <footer className="mt-6 border-t border-slate-200 pt-3 text-xs text-slate-500">FactoRH · Informe confidencial de resultados agregados{demo?" · DEMOSTRACIÓN":""}</footer>
 </article>;
}
