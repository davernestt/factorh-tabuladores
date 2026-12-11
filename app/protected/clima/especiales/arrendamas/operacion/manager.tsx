"use client";
import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
type Invite={id:string;isTest:boolean;status:string;name:string;email:string;url:string|null};
type Campaign={status:string;capacity:number;target_population:number;title:string};
type Payload={campaign:Campaign;links:Invite[];complete:number;names:number;testDone:number};
function csvCell(s:string){return '"'+(/^[=+\-@\t\r]/.test(s)?"'"+s:s).replace(/"/g,'""')+'"';}
export default function ArrendamasManager(){
 const [data,setData]=useState<Payload|null>(null),[busy,setBusy]=useState(false),[err,setErr]=useState(""),[notice,setNotice]=useState("");
 const [list,setList]=useState(""),[filter,setFilter]=useState("all");
 async function refresh(){
  try{
   const r=await fetch("/api/clima-especial/admin",{cache:"no-store"});
   const d=await r.json();if(!r.ok)throw Error(d.error||"Error al consultar");
   setData(d);
  }catch(e){setErr(e instanceof Error?e.message:"Error de consulta");}
 }
 useEffect(()=>{void refresh()},[]);
 const real=data?.links.filter(x=>!x.isTest)||[];
 const tests=data?.links.filter(x=>x.isTest)||[];
 const shown=useMemo(()=>real.filter(x=>filter==="all"||filter==="completed"&&x.status==="completed"||filter==="pending"&&x.status!=="completed"),[real,filter]);
 const assigned=real.filter(x=>x.email).length;
 async function copy(value:string|null){
  if(!value){setErr("Esta liga no es recuperable");return;}
  try{await navigator.clipboard.writeText(value);setNotice("Liga copiada");setErr("");}
  catch{setErr("El navegador no permitió copiar. Utiliza la exportación CSV.");}
 }
 function parseNames(){
  const rows=list.trim().split(/\r?\n/).filter(Boolean).map(line=>{
   const cells=line.split(/[\t;,]/).map(s=>s.trim().replace(/^"|"$/g,""));
   return {name:cells.slice(0,-1).join(" ").trim(),email:cells[cells.length-1]||""};
  });
  return rows.filter((r,i)=>!(i===0&&/correo|e-mail|email/i.test(r.email)));
 }
 async function action(which:"assign"|"activate"|"new_test"|"close"){
  setBusy(true);setErr("");setNotice("");
  try{
   const records=which==="assign"?parseNames():undefined;
   if(which==="assign"&&!records?.length)throw Error("Pega la lista de nombres y correos (una persona por línea).");
   if(which==="assign"&&records!.length>(data?.campaign.capacity||0)-assigned)throw Error("Hay más personas que ligas sin asignar.");
   if(which==="activate"&&!confirm("¿Confirmas que el cuestionario fue aprobado y quieres habilitar las ligas reales de la campaña?"))return;
   if(which==="close"&&!confirm("¿Confirmas el cierre DEFINITIVO de la aplicación? Después ya no se pueden recibir respuestas reales."))return;
   const r=await fetch("/api/clima-especial/admin",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:which,records})});
   const x=await r.json();if(!r.ok)throw Error(x.error||"No fue posible guardar");
   if(which==="assign"){setList("");setNotice("Se asignaron "+x.assigned+" colaboradores. Sus nombres solo aparecen en el control interno.");}
   else if(which==="new_test")setNotice("Nueva liga de prueba creada. No afectará el reporte.");
   else if(which==="close")setNotice("Campaña cerrada. El reporte real ya puede consultarse.");
   else setNotice("Campaña abierta. Ya puedes compartir las ligas reales.");
   await refresh();
  }catch(e){setErr(e instanceof Error?e.message:"Error de operación");}
  finally{setBusy(false);}
 }
 function download(){
  const rows=[["numero","nombre_control_interno","correo_control_interno","estado","liga"],...real.map((x,i)=>[String(i+1),x.name,x.email,x.status==="completed"?"Completada":"Pendiente",x.url||""])];
  const csv="\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="FactoRH_Arrendamas_Control_Privado.csv";a.click();URL.revokeObjectURL(url);
 }
 if(!data)return <p className="rounded-xl bg-white p-7 text-neutral-600">{err||"Consultando control interno..."}</p>;
 return <div className="space-y-6">
  <section className="rounded-3xl bg-white p-6 shadow-sm">
   <div className="flex flex-wrap items-start justify-between gap-4">
    <div><p className="text-xs font-black uppercase tracking-widest text-orange-600">FactoRH · Control reservado para administración</p>
    <h2 className="mt-2 text-2xl font-black text-neutral-800">Operación Arrendamás</h2>
    <p className="mt-2 text-sm text-neutral-600">La empresa recibirá solo métricas agregadas. Este listado de personas y estado de participación no se incorpora a ningún reporte.</p></div>
    <span className="rounded-full bg-orange-50 px-4 py-2 text-sm font-bold text-orange-700">{data.campaign.status==="draft"?"Borrador":data.campaign.status==="open"?"Aplicación abierta":"Cerrada"}</span>
   </div>
   <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
    {[[String(data.campaign.target_population),"Población prevista"],[String(real.length)+"/"+data.campaign.capacity,"Ligas reales"],[String(assigned),"Identidades asignadas"],[String(data.complete),"Encuestas completadas"]].map(([v,k])=>
    <div className="rounded-2xl bg-neutral-50 p-4" key={k}><p className="text-3xl font-black text-neutral-800">{v}</p><p className="mt-1 text-xs text-neutral-600">{k}</p></div>)}
   </div>
  </section>
  <section className="rounded-3xl border border-orange-200 bg-white p-6 shadow-sm">
   <h3 className="text-xl font-black text-neutral-800">1. Liga para dar el visto bueno</h3>
   <p className="mt-2 text-sm leading-6 text-neutral-600">Comparte esta liga con la persona que validará el cuestionario. Es una prueba aislada: al terminar, no afectará los indicadores reales.</p>
   <div className="mt-4 flex flex-wrap gap-2">
    {tests.filter(x=>x.status==="pending").map(x=><div key={x.id} className="flex flex-wrap gap-2">
     <button onClick={()=>void copy(x.url)} className="rounded-xl bg-orange-600 px-4 py-3 text-sm font-bold text-white">Copiar liga de prueba</button>
     {x.url&&<a href={"https://wa.me/?text="+encodeURIComponent("Te compartimos la encuesta de prueba de clima laboral Arrendamás. Esta versión es únicamente de validación y no participa en las métricas: "+x.url)} target="_blank" rel="noopener noreferrer" className="rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white">Enviar por WhatsApp</a>}
     {x.url&&<a href={x.url} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-neutral-300 px-4 py-3 text-sm font-bold">Abrir prueba</a>}
    </div>)}
    {!tests.some(x=>x.status==="pending")&&<div className="flex flex-wrap items-center gap-3"><p className="text-sm text-orange-700">Hay {data.testDone} pruebas finalizadas, fuera de las métricas reales.</p><button disabled={busy||tests.length>=5} onClick={()=>void action("new_test")} className="rounded-xl bg-orange-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-40">Generar otra liga de prueba</button></div>}
   </div>
  </section>
  <section className="rounded-3xl bg-white p-6 shadow-sm">
   <h3 className="text-xl font-black text-neutral-800">2. Incorporar nombres y correos</h3>
   <p className="mt-2 text-sm leading-6 text-neutral-600">Pega los datos del cliente en formato <strong>Nombre,correo@empresa.com</strong>, una persona por línea. Se asignarán a las ligas libres en orden. No cargues teléfonos, fechas de nacimiento ni información adicional.</p>
   <textarea value={list} onChange={e=>setList(e.target.value)} rows={5} placeholder={"Ana López,ana@empresa.com\nLuis Pérez,luis@empresa.com"} className="mt-4 w-full rounded-xl border border-neutral-300 p-3 text-sm"/>
   <button disabled={busy||!list.trim()} onClick={()=>void action("assign")} className="mt-3 rounded-xl bg-neutral-800 px-5 py-3 text-sm font-bold text-white disabled:opacity-40">Asignar ligas a colaboradores</button>
   <p className="mt-3 text-xs text-neutral-500">Las identidades y correos quedan solamente en el control interno. Al descargar el CSV, protégelo porque contiene enlaces de acceso únicos.</p>
  </section>
  <section className="rounded-3xl bg-white p-6 shadow-sm">
   <div className="flex flex-wrap items-center justify-between gap-3"><div>
   <h3 className="text-xl font-black text-neutral-800">3. Seguimiento de invitaciones</h3>
   <p className="mt-1 text-sm text-neutral-500">Puedes localizar a quienes aún faltan y enviarles recordatorios sin ver su contenido de respuesta.</p></div>
   <button onClick={download} className="rounded-xl border border-neutral-300 px-4 py-3 text-sm font-bold">Exportar CSV privado</button>
   </div>
   <div className="mt-4 flex flex-wrap gap-2">
    {([["all","Todas"],["pending","Pendientes"],["completed","Completadas"]] as const).map(([key,label])=><button key={key} onClick={()=>setFilter(key)} className={"rounded-lg px-3 py-2 text-sm font-bold "+(filter===key?"bg-orange-600 text-white":"bg-neutral-100 text-neutral-700")}>{label}</button>)}
    <button onClick={()=>void refresh()} className="rounded-lg border border-neutral-200 px-3 py-2 text-sm font-bold">Actualizar</button>
   </div>
   <div className="mt-4 max-h-[540px] divide-y divide-neutral-100 overflow-y-auto">{shown.map((it,i)=><div key={it.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
    <div><p className="text-sm font-bold text-neutral-800">{it.name||"Liga sin asignar"} <span className="font-normal text-neutral-500">{it.email}</span></p>
    <p className={"text-xs "+(it.status==="completed"?"text-emerald-700":"text-orange-700")}>{it.status==="completed"?"Encuesta completada":"Pendiente"}</p></div>
    <div className="flex flex-wrap gap-2">
     <button disabled={!it.url} onClick={()=>void copy(it.url)} className="rounded-lg border border-neutral-300 px-3 py-2 text-xs font-bold disabled:opacity-40">Copiar liga</button>
     {it.url&&it.email&&<a href={"mailto:"+encodeURIComponent(it.email)+"?subject="+encodeURIComponent("Arrendamás | Invitación a la Encuesta de Clima Laboral 2026")+"&body="+encodeURIComponent(["Hola, "+(it.name.trim().split(/\s+/)[0]||"colaborador")+",","", "Como parte de las iniciativas de mejora organizacional de Arrendamás, te invitamos a participar en la Encuesta de Clima Laboral 2026.","","Tu opinión es importante para conocer el ambiente de trabajo e identificar oportunidades de mejora.","","RESPONDER ENCUESTA DE CLIMA LABORAL",it.url,"","Tu participación es confidencial. Esta liga es personal y de un solo uso; por favor, no la compartas.","Puedes responder desde tu computadora o celular.","","Agradecemos tu tiempo y sinceridad.","","FactoRH | Consultoría en Recursos Humanos","Soporte: 33 2372 0905 · David@factorh.com.mx"].join("\r\n"))} className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-800">Preparar correo</a>}
    </div>
   </div>)}</div>
  </section>
  <section className="rounded-3xl bg-white p-6 shadow-sm">
   <h3 className="text-xl font-black text-neutral-800">4. Liberar aplicación real</h3>
   <p className="mt-2 text-sm leading-6 text-neutral-600">Activa las ligas reales únicamente cuando el cliente apruebe todas las preguntas, incluida la de denuncia. Las respuestas de prueba nunca se suman al reporte.</p>
   <button disabled={busy||data.campaign.status!=="draft"} onClick={()=>void action("activate")} className="mt-4 rounded-xl bg-orange-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-40">Aprobar y abrir campaña</button>
  </section>
  {data.campaign.status==="open"&&<section className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm">
   <h3 className="text-xl font-black text-neutral-800">5. Cierre y reporte real</h3>
   <p className="mt-2 text-sm text-neutral-600">Cuando termine la aplicación, cierra la campaña para liberar el informe. Se requieren al menos cinco encuestas reales completas. Esta acción es definitiva.</p>
   <button disabled={busy||data.complete<5} onClick={()=>void action("close")} className="mt-4 rounded-xl bg-neutral-800 px-5 py-3 text-sm font-bold text-white disabled:opacity-40">Cerrar campaña y habilitar reporte final</button>
  </section>}
  <p className="text-sm text-neutral-500">Para presentar un ejemplo específico al cliente, utiliza el <Link className="font-bold text-orange-600" href="/demo-clima/arrendamas-reporte" target="_blank">reporte ejecutivo DEMO Arrendamás</Link>. Sus valores son simulados. El <Link className="font-bold text-orange-600" href="/protected/clima/especiales/arrendamas/reporte">reporte real</Link> solo estará disponible después del cierre y con al menos cinco encuestas completas.</p>
  {err&&<p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{err}</p>}
  {notice&&<p role="status" className="rounded-xl bg-orange-50 p-4 text-sm font-bold text-orange-800">{notice}</p>}
 </div>;
}
