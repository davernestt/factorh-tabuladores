"use client";
import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
type Question={position:number;rubric:string;attribute:string;prompt:string;kind:"likert"|"open";required:boolean};
type Draft={position:number;score:number|null;answer_text:string|null};
type Data={title:string;organization:string;consent:string;isTest:boolean;completed:boolean;questions:Question[];draft:Draft[]};
const labels=["Totalmente en desacuerdo","En desacuerdo","Ni de acuerdo ni en desacuerdo","De acuerdo","Totalmente de acuerdo"];
export default function SpecialSurveyForm({token}:{token:string}){
 const [data,setData]=useState<Data|null>(null);
 const [loading,setLoading]=useState(true),[error,setError]=useState(""),[busy,setBusy]=useState(false),[done,setDone]=useState(false);
 const [scores,setScores]=useState<Record<number,number>>({});
 const [comments,setComments]=useState<Record<number,string>>({});
 const [page,setPage]=useState(0);
 useEffect(()=>{
  let alive=true;
  void fetch("/api/clima-especial/participante?token="+encodeURIComponent(token),{cache:"no-store"})
  .then(async r=>{const x=await r.json();if(!r.ok)throw Error(x.error||"No fue posible cargar");return x as Data;})
  .then(x=>{if(!alive)return;setData(x);setDone(x.completed);setScores(Object.fromEntries((x.draft||[]).filter(z=>typeof z.score==="number").map(z=>[z.position,z.score as number])) as Record<number,number>);setComments(Object.fromEntries((x.draft||[]).filter(z=>z.answer_text!==null).map(z=>[z.position,z.answer_text||""])));})
  .catch(e=>{if(alive)setError(e instanceof Error?e.message:"Error al cargar");})
  .finally(()=>{if(alive)setLoading(false);});
  return ()=>{alive=false};
 },[token]);
 const questions=data?.questions||[];
 const groups=useMemo(()=>{
  const result:Question[][]=[];let current:Question[]=[];let name="";
  for(const q of questions){
   if(current.length>=7||current.length>0&&q.rubric!==name){result.push(current);current=[];}
   if(!current.length)name=q.rubric;
   current.push(q);
  }
  if(current.length)result.push(current);
  return result;
 },[questions]);
 const part=groups[page]||[],total=questions.filter(q=>q.kind==="likert").length;
 const count=questions.filter(q=>q.kind==="likert"&&scores[q.position]>=1&&scores[q.position]<=5).length;
 function payload(){
  const answers:Array<{position:number;score?:number;text?:string}>=[];
  for(const q of questions){
   if(q.kind==="likert"){
    if(Number.isInteger(scores[q.position]))answers.push({position:q.position,score:scores[q.position]});
   }else{
    answers.push({position:q.position,text:comments[q.position]||""});
   }
  }
  return answers;
 }
 async function save(finish:boolean){
  if(busy)return;
  if(!finish&&part.some(q=>q.kind==="likert"&&!Number.isInteger(scores[q.position]))){
    setError("Responde todas las afirmaciones de esta sección para continuar.");return;
  }
  if(finish&&count!==total){setError("Faltan "+(total-count)+" afirmaciones por responder.");return;}
  setBusy(true);setError("");
  try{
   const r=await fetch("/api/clima-especial/participante",{method:"POST",
    headers:{"Content-Type":"application/json"},body:JSON.stringify({token,action:finish?"finish":"save",answers:payload()})});
   const x=await r.json();
   if(!r.ok)throw Error(x.error||"No se pudieron guardar las respuestas.");
   if(finish){setDone(true);}else{setPage(x=>Math.min(groups.length-1,x+1));window.scrollTo(0,0);}
  }catch(e){setError(e instanceof Error?e.message:"Error de conexión. Conserva la página abierta.");}
  finally{setBusy(false);}
 }
 if(loading)return <main className="min-h-screen bg-neutral-100 p-10 text-center text-neutral-700">Cargando encuesta segura...</main>;
 if(done)return <main className="min-h-screen bg-neutral-100 p-7"><div className="mx-auto mt-16 max-w-xl rounded-3xl bg-white p-10 text-center"><h1 className="text-3xl font-black text-neutral-800">¡Gracias por participar!</h1><p className="mt-5 text-neutral-600">Tus respuestas quedaron registradas. Esta liga es de un solo uso.</p>{data?.isTest&&<p className="mt-4 text-sm font-bold text-orange-700">Prueba completada: no se contabilizará en resultados reales.</p>}</div></main>;
 if(!data)return <main className="min-h-screen bg-neutral-100 p-8 text-center text-red-700">{error||"Enlace no disponible"}</main>;
 return <main className="min-h-screen bg-neutral-100 px-4 py-7">
 <div className="mx-auto max-w-4xl space-y-5">
 <header className="rounded-3xl bg-white p-6 shadow-sm sm:p-9">
  <p className="text-xs font-black uppercase tracking-widest text-orange-600">FactoRH · Encuesta de Clima Laboral</p>
  <h1 className="mt-3 text-2xl font-black text-neutral-800 sm:text-3xl">{data.title}</h1>
  <p className="mt-3 text-sm leading-6 text-neutral-600">{data.consent}</p>
  <p className="mt-3 text-xs leading-5 text-neutral-500">El equipo de FactoRH puede comprobar únicamente qué invitaciones se completaron para efectos de seguimiento. No se muestra a la empresa una tabla que relacione personas con respuestas. Evita escribir nombres o detalles identificables en los comentarios.</p>
  {data.isTest&&<p className="mt-4 rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm font-black text-orange-800">MODO PRUEBA — tus respuestas no se incluirán en las métricas del cliente.</p>}
  <div className="mt-5 flex items-center justify-between text-xs font-bold text-neutral-700"><span>Sección {page+1} de {groups.length}</span><span>{count} / {total} afirmaciones respondidas</span></div>
  <div className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-100"><div className="h-full rounded-full bg-orange-500" style={{width:(100*count/Math.max(1,total))+"%"}}/></div>
 </header>
 <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-9">
  <p className="text-xs font-bold uppercase tracking-widest text-orange-600">{part[0]?.rubric}</p>
  <h2 className="mt-2 text-xl font-black text-neutral-800">Tu opinión es importante</h2>
  <p className="mt-2 text-sm text-neutral-600">1 = Totalmente en desacuerdo · 5 = Totalmente de acuerdo</p>
  <div className="mt-7 space-y-8">{part.map(q=><fieldset key={q.position} className="border-b border-neutral-100 pb-7">
   <legend className="text-base font-bold leading-7 text-neutral-800">{q.position}. {q.prompt}</legend>
   {q.kind==="likert"?<div className="mt-4 grid gap-2 sm:grid-cols-5">{labels.map((label,i)=><label key={i} className={"flex cursor-pointer gap-2 rounded-xl border p-3 text-xs leading-5 "+(scores[q.position]===i+1?"border-orange-500 bg-orange-50":"border-neutral-200")}>
    <input type="radio" name={"q"+q.position} checked={scores[q.position]===i+1} onChange={()=>{setScores(s=>({...s,[q.position]:i+1}));setError("");}} className="mt-1 accent-orange-600"/>
    <span><strong>{i+1}.</strong> {label}</span>
   </label>)}</div>:
   <div className="mt-4"><p className="mb-2 text-xs text-neutral-600">Respuesta opcional y confidencial. No constituye un canal de emergencia ni reemplaza el procedimiento formal de denuncias de tu organización.</p>
   <textarea rows={4} value={comments[q.position]||""} onChange={e=>setComments(s=>({...s,[q.position]:e.target.value}))} maxLength={2500}
    className="w-full rounded-xl border border-neutral-300 p-3 text-sm" placeholder="Escribe tu respuesta si deseas compartirla..."/></div>}
  </fieldset>)}</div>
  {error&&<p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
  <div className="mt-7 flex flex-wrap justify-between gap-3">
   <button type="button" disabled={page===0||busy} onClick={()=>{setPage(p=>p-1);setError("");window.scrollTo(0,0)}} className="rounded-xl border border-neutral-300 px-5 py-3 text-sm font-bold disabled:opacity-30">Anterior</button>
   {page<groups.length-1?
    <button type="button" disabled={busy} onClick={()=>void save(false)} className="rounded-xl bg-neutral-800 px-6 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?"Guardando...":"Guardar y continuar →"}</button>:
    <button type="button" disabled={busy||count!==total} onClick={()=>void save(true)} className="rounded-xl bg-orange-600 px-6 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?"Enviando...":"Finalizar y enviar respuestas"}</button>}
  </div>
  <p className="mt-4 text-xs text-neutral-500">Tus respuestas se guardan al pulsar «Guardar y continuar». Si sales antes de finalizar, puedes volver con la misma liga para recuperar el avance guardado.</p>
 </section></div></main>;
}
