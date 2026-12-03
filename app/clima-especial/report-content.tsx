import FactoRHLogo from "@/components/factorh-logo";
export type SpecialAggregate={
 suppressed:boolean;completed:number;target:number;capacity?:number;
 rubrics?:Array<{name:string;score:number;responses:number}>;
 attributes?:Array<{rubric:string;name:string;score:number;responses:number}>;
 items?:Array<{position:number;rubric:string;attribute:string;prompt:string;score:number;favorability:number;answered:number}>;
 openQuestions?:Array<{position:number;prompt:string;supplied:number}>;
};
const val=(x:number|null|undefined)=>typeof x==="number"?x.toFixed(1):"—";
const bar=(score:number)=>Math.max(0,Math.min(100,score));
export default function ArrendamasReport({data,demo}:{data:SpecialAggregate;demo:boolean}){
 const rubric=(data.rubrics||[]).slice().sort((a,b)=>a.score-b.score);
 const strengths=[...rubric].reverse().slice(0,2);
 const opportunities=rubric.slice(0,2);
 return <article className="mx-auto max-w-5xl bg-white p-6 text-neutral-800 shadow-md print:max-w-none print:overflow-visible print:p-0 print:shadow-none sm:p-10">
  <header className="flex flex-wrap justify-between gap-5 border-b-4 border-orange-500 pb-6">
   <div><FactoRHLogo className="h-12 w-auto"/><p className="mt-3 text-xs font-extrabold uppercase tracking-widest text-orange-600">Clima Laboral · Encuesta a la medida</p></div>
   <div className="text-right"><p className="text-xl font-black">Arrendamás</p><p className="mt-1 text-xs text-neutral-500">Reporte ejecutivo · Cuestionario personalizado</p></div>
  </header>
  {demo&&<p className="mt-5 rounded-xl border-2 border-dashed border-orange-500 p-3 text-center text-sm font-black text-orange-700">DEMOSTRACIÓN · RESULTADOS SIMULADOS · NO SON DATOS DE ARRENDAMÁS</p>}
  <section className="mt-7 rounded-2xl bg-slate-800 p-7 text-white print:break-inside-avoid">
   <p className="text-xs font-black uppercase tracking-widest text-orange-300">Diagnóstico de percepción organizacional</p>
   <h1 className="mt-3 text-3xl font-black">Resultados de Clima Laboral</h1>
   <p className="mt-4 text-sm text-slate-200">Seis rubros · 24 atributos · 111 afirmaciones con escala de 1 a 5</p>
  </section>
  <section className="mt-8 print:break-inside-avoid">
   <h2 className="text-xl font-black">01. Participación y alcance</h2>
   <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
    <div className="rounded-xl bg-orange-50 p-5"><p className="text-4xl font-black text-orange-700">{data.completed}</p><p className="mt-2 text-xs font-semibold">Encuestas completas contabilizadas</p></div>
    <div className="rounded-xl bg-neutral-100 p-5"><p className="text-4xl font-black">{data.target}</p><p className="mt-2 text-xs font-semibold">Población inicialmente prevista</p></div>
    <div className="col-span-2 rounded-xl bg-neutral-100 p-5 sm:col-span-1"><p className="text-sm font-black">Solo quienes respondieron</p><p className="mt-2 text-xs text-neutral-600">Los promedios no incluyen las encuestas pendientes ni las ligas de prueba.</p></div>
   </div>
  </section>
  <section className="mt-9">
   <h2 className="text-xl font-black">02. Resultados por rubro</h2>
   <p className="mt-2 text-sm text-neutral-600">Índice descriptivo de 0 a 100. El resultado se obtiene de la escala de respuesta 1–5; no es un baremo externo ni un índice C3.</p>
   <div className="mt-5 space-y-3">{(data.rubrics||[]).map(r=><div key={r.name} className="break-inside-avoid rounded-xl border border-neutral-200 p-4">
    <div className="flex justify-between gap-3 text-sm"><strong>{r.name}</strong><strong className="text-orange-700">{val(r.score)} / 100</strong></div>
    <div className="mt-3 h-3 overflow-hidden rounded-full bg-neutral-100"><div className="h-full bg-orange-500 print-color-adjust-exact" style={{width:bar(r.score)+"%",printColorAdjust:"exact"}}/></div>
   </div>)}</div>
  </section>
  <section className="mt-9 print:break-before-page">
   <h2 className="text-xl font-black">03. Resultados por atributo</h2>
   <div className="mt-5 grid gap-3 sm:grid-cols-2">{(data.attributes||[]).map(a=><div key={a.rubric+a.name} className="break-inside-avoid rounded-xl border border-neutral-200 p-4">
    <p className="text-xs font-bold text-orange-600">{a.rubric}</p><div className="mt-2 flex justify-between gap-3 text-sm"><strong>{a.name}</strong><strong>{val(a.score)}</strong></div>
    <div className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-100"><div className="h-full bg-orange-500" style={{width:bar(a.score)+"%",printColorAdjust:"exact"}}/></div>
   </div>)}</div>
  </section>
  <section className="mt-9">
   <h2 className="text-xl font-black">04. Lectura ejecutiva</h2>
   <div className="mt-4 grid gap-5 sm:grid-cols-2">
    <div className="break-inside-avoid rounded-xl bg-neutral-50 p-5"><p className="font-black text-neutral-800">Rubros con puntuación relativamente más alta</p>{strengths.map(x=><p key={x.name} className="mt-3 text-sm">{x.name} · <strong>{val(x.score)}</strong></p>)}</div>
    <div className="break-inside-avoid rounded-xl bg-orange-50 p-5"><p className="font-black text-orange-800">Prioridades para profundizar</p>{opportunities.map(x=><p key={x.name} className="mt-3 text-sm">{x.name} · <strong>{val(x.score)}</strong></p>)}</div>
   </div>
   <p className="mt-4 text-sm leading-7 text-neutral-600">Las diferencias entre rubros son observaciones internas de esta muestra. Antes de decidir intervenciones, conviene contrastarlas con entrevistas, indicadores operativos y contexto organizacional. No se infiere causalidad.</p>
  </section>
  <section className="mt-9 print:break-before-page">
   <h2 className="text-xl font-black">05. Detalle por afirmación</h2>
   <p className="mt-2 text-xs text-neutral-600">Favorabilidad: porcentaje de respuestas 4 o 5. Las preguntas abiertas no se incluyen como citas literales para proteger la confidencialidad.</p>
   <div className="mt-4 divide-y divide-neutral-200">{(data.items||[]).map(i=><div key={i.position} className="grid break-inside-avoid grid-cols-[1fr_auto] gap-4 py-3 text-sm">
    <div><p className="text-xs font-semibold text-orange-600">{i.rubric} · {i.attribute}</p><p className="mt-1 leading-6">{i.position}. {i.prompt}</p></div>
    <div className="text-right"><p className="font-black">{val(i.score)}</p><p className="text-xs text-neutral-500">{val(i.favorability)}% favorable</p></div>
   </div>)}</div>
  </section>
  <section className="mt-9 break-inside-avoid border-t-4 border-orange-500 pt-6">
   <h2 className="text-xl font-black">06. Notas metodológicas y privacidad</h2>
   <p className="mt-3 text-xs leading-6 text-neutral-600">Cuestionario propio de Arrendamás, transcrito y revisado editorialmente para su aplicación mediante FactoRH. Los índices descriptivos se calculan exclusivamente con respuestas completas reales. No constituyen una evaluación clínica, una escala psicométrica validada ni un diagnóstico conforme a NOM-035. La relación entre nombres, correos y estado de participación permanece en una consola privada; ningún nombre aparece en este reporte.</p>
   <p className="mt-2 text-xs leading-6 text-neutral-600">Las preguntas abiertas, incluida la relativa a denuncias, requieren atención confidencial por un canal interno autorizado. Este reporte no reproduce comentarios que puedan identificar a personas. Los datos de demostración, cuando corresponda, son ficticios.</p>
  </section>
 </article>;
}
