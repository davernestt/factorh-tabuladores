"use client";
import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {specialClimateEmail} from "@/lib/clima/special-email";
type ProgressStatus="pending"|"in_progress"|"completed";
type Invite={id:string;isTest:boolean;status:string;progressStatus:ProgressStatus;name:string;email:string;url:string|null};
type Campaign={status:string;capacity:number;target_population:number;title:string};
type Payload={campaign:Campaign;links:Invite[];complete:number;inProgress:number;pending:number;names:number;testDone:number};
type EmailData={campaign:Campaign;schedule:null|{status:string;scheduled_at:string|null;timezone:string;expected_recipients:number};authorized:number;addressedRecipients:number;distinctRecipients:number;excludedRecipients:number;scheduled:number;accepted:number;delivered:number;bounced:number;errors:number;completed:number;pending:number;participation:number;providerConfigured:boolean;domainVerified:boolean;providerReady:boolean;testAvailable:boolean;jobsByInvite:Record<string,{status:string;lastError:string|null;scheduledAt:string|null}>};
type MailAction="test"|"schedule"|"reschedule"|"cancel_schedule"|"send_one_now"|"send_campaign_now"|"remind_pending"|"retry_failed";
function csvCell(s:string){return '"'+(/^[=+\-@\t\r]/.test(s)?"'"+s:s).replace(/"/g,'""')+'"';}
export default function ArrendamasManager(){
 const [data,setData]=useState<Payload|null>(null),[mail,setMail]=useState<EmailData|null>(null),[busy,setBusy]=useState(false),[err,setErr]=useState(""),[notice,setNotice]=useState("");
 const [list,setList]=useState(""),[filter,setFilter]=useState("all"),[scheduleLocal,setScheduleLocal]=useState("2026-12-14T10:00");
 async function refresh(){
  try{
   const [r,mailResponse]=await Promise.all([fetch("/api/clima-especial/admin",{cache:"no-store"}),fetch("/api/clima-especial/email",{cache:"no-store"})]);
   const [d,m]=await Promise.all([r.json(),mailResponse.json()]);if(!r.ok)throw Error(d.error||"Error al consultar");if(!mailResponse.ok)throw Error(m.error||"Error al consultar envíos");
   setData(d);setMail(m);
  }catch(e){setErr(e instanceof Error?e.message:"Error de consulta");}
 }
 useEffect(()=>{void refresh();const timer=window.setInterval(()=>void refresh(),30000);return()=>window.clearInterval(timer)},[]);
 const real=data?.links.filter(x=>!x.isTest)||[];
 const tests=data?.links.filter(x=>x.isTest)||[];
 const shown=useMemo(()=>real.filter(x=>filter==="all"||filter==="completed"&&x.progressStatus==="completed"||filter==="in_progress"&&x.progressStatus==="in_progress"||filter==="pending"&&x.progressStatus==="pending"||filter==="email_failed"&&mail?.jobsByInvite[x.id]?.status==="failed"||filter==="email_scheduled"&&mail?.jobsByInvite[x.id]?.status==="scheduled").sort((a,b)=>a.name.localeCompare(b.name,"es-MX",{sensitivity:"base"})),[real,filter,mail]);
 const assigned=real.filter(x=>x.email).length;
 const targetPopulation=Math.max(1,data?.campaign.target_population||0);
 const completionPct=Math.round(((data?.complete||0)/targetPopulation)*1000)/10;
 const startedPct=Math.round((((data?.complete||0)+(data?.inProgress||0))/targetPopulation)*1000)/10;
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
 async function mailAction(which:MailAction,inviteId?:string){
  setBusy(true);setErr("");setNotice("");
  try{
   const prompts:Partial<Record<MailAction,string>>={
    test:"Se enviará un correo de prueba solo a David@factorh.com.mx usando la liga de prueba. ¿Continuar?",
    schedule:`Se programarán exactamente 64 invitaciones reales para el ${new Intl.DateTimeFormat("es-MX",{dateStyle:"long",timeZone:"America/Mexico_City"}).format(new Date(`${scheduleLocal}:00-06:00`))} a las ${scheduleLocal.slice(11,16)} de Guadalajara. ¿Confirmas la programación?`,
    reschedule:"Se modificará la hora de las invitaciones programadas. ¿Confirmas el cambio?",
    cancel_schedule:"Se cancelarán las invitaciones que aún estén programadas en Resend. ¿Continuar?",
    send_one_now:"Esta invitación real se adelantará y se enviará en aproximadamente dos minutos. ¿Continuar?",
    send_campaign_now:"Se adelantarán todas las invitaciones pendientes y se enviarán en aproximadamente dos minutos. ¿Confirmas el envío de toda la campaña?",
    remind_pending:"Se enviará un recordatorio únicamente a quienes aún no han contestado. ¿Continuar?",
    retry_failed:"Se reintentará el envío de las invitaciones fallidas pendientes. ¿Continuar?",
   };
   if(prompts[which]&&!confirm(prompts[which]!))return;
   const scheduledAt=which==="schedule"||which==="reschedule"?new Date(`${scheduleLocal}:00-06:00`).toISOString():undefined;
   const r=await fetch("/api/clima-especial/email",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:which,inviteId,scheduledAt})});
   const result=await r.json();
   if(!r.ok&&r.status!==207)throw Error(result.error||"No se pudo completar el envío");
   if(which==="test")setNotice(result.ok?"Prueba aceptada por Resend para David@factorh.com.mx. Verifica la entrega en su bandeja.":result.error||"La prueba no pudo enviarse.");
   else if(which==="schedule"||which==="reschedule")setNotice(result.failed?`Programados ${result.scheduled} de ${result.expected}; ${result.failed} requieren reintento.`:`Resend aceptó la programación de los ${result.scheduled} correos.`);
   else if(which==="cancel_schedule")setNotice(`Cancelados ${result.cancelled}; ${result.failed} siguen requiriendo revisión.`);
   else if(which==="retry_failed")setNotice(`Reintentados ${result.retried}; ${result.failed} continúan fallidos.`);
   else setNotice(`Solicitudes aceptadas por Resend: ${result.scheduled}; errores: ${result.failed}.`);
   await refresh();
  }catch(e){setErr(e instanceof Error?e.message:"Error de envío");}
  finally{setBusy(false);}
 }
 function download(){
  const rows=[["numero","nombre_control_interno","correo_control_interno","estado_encuesta","estado_correo","fecha_programada","liga"],...real.map((x,i)=>[String(i+1),x.name,x.email,x.progressStatus==="completed"?"Contestada":x.progressStatus==="in_progress"?"En proceso":"Pendiente",mail?.jobsByInvite[x.id]?.status||"Sin envío",mail?.jobsByInvite[x.id]?.scheduledAt||"",x.url||""])];
  const csv="\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="FactoRH_Arrendamas_Control_Privado.csv";a.click();URL.revokeObjectURL(url);
 }
 function downloadDailyCut(){
  if(!data)return;
  const now=new Date();
  const date=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Mexico_City",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
  const time=new Intl.DateTimeFormat("en-GB",{timeZone:"America/Mexico_City",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(now);
  const rows=[
   ["Corte diario de participación","Valor"],
   ["Campaña",data.campaign.title],
   ["Fecha y hora (Guadalajara)",date+" "+time],
   ["Población prevista",data.campaign.target_population],
   ["Ligas reales",real.length],
   ["Encuestas completadas",data.complete],
   ["Encuestas en proceso",data.inProgress],
   ["Encuestas pendientes",data.pending],
   ["Avance completado (%)",completionPct],
   ["Participantes que iniciaron (%)",startedPct]
  ];
  const csv="\\uFEFF"+rows.map(row=>row.map(value=>csvCell(String(value))).join(",")).join("\\r\\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="Corte_diario_Arrendamas_"+date+"_"+time.replace(":","-")+".csv";a.click();URL.revokeObjectURL(url);
 }
 const preview=specialClimateEmail("María López","https://factorh-evaluaciones.vercel.app/clima-especial/ligaprueba").html;
 if(!data)return <p className="rounded-xl bg-white p-7 text-neutral-600">{err||"Consultando control interno..."}</p>;
 return <div className="space-y-6">
  <section className="rounded-3xl bg-white p-6 shadow-sm">
   <div className="flex flex-wrap items-start justify-between gap-4">
    <div><p className="text-xs font-black uppercase tracking-widest text-orange-600">FactoRH · Control reservado para administración</p>
    <h2 className="mt-2 text-2xl font-black text-neutral-800">Operación Arrendamás</h2>
    <p className="mt-2 text-sm text-neutral-600">La empresa recibirá solo métricas agregadas. Este listado de personas y estado de participación no se incorpora a ningún reporte.</p></div>
    <span className="rounded-full bg-orange-50 px-4 py-2 text-sm font-bold text-orange-700">{data.campaign.status==="draft"?"Borrador":data.campaign.status==="open"?"Aplicación abierta":"Cerrada"}</span>
   </div>
   {data.campaign.status==="closed"&&<div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
    <div className="min-w-0 flex-1">
     <h3 className="text-lg font-black text-emerald-900">Campaña cerrada · Reporte ejecutivo</h3>
     <p className="mt-1 text-sm text-emerald-800">{data.complete>=5?`${data.complete} encuestas reales completas. Consulta los resultados agregados y guarda el informe en PDF.`:"Se requieren al menos cinco encuestas completas para emitir el informe."}</p>
    </div>
    {data.complete>=5&&<Link href="/protected/clima/especiales/arrendamas/reporte" className="inline-flex items-center rounded-xl bg-orange-600 px-6 py-3 font-bold text-white shadow-sm hover:bg-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600">Generar reporte ejecutivo</Link>}
   </div>}
   <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
    {[[String(data.campaign.target_population),"Población prevista"],[String(real.length)+"/"+data.campaign.capacity,"Ligas reales"],[String(assigned),"Identidades asignadas"],[String(data.complete),"Contestadas"],[String(data.inProgress),"En proceso"],[String(data.pending),"Pendientes"]].map(([v,k])=>
    <div className="rounded-2xl bg-neutral-50 p-4" key={k}><p className="text-3xl font-black text-neutral-800">{v}</p><p className="mt-1 text-xs text-neutral-600">{k}</p></div>)}
   </div>
   <div className="mt-4 rounded-2xl border border-orange-100 bg-orange-50/60 p-4">
    <div className="flex flex-wrap items-center justify-between gap-4">
     <div className="min-w-64 flex-1">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
       <p className="text-sm font-bold text-neutral-800">Avance de encuestas completadas</p>
       <p className="text-lg font-black text-orange-700">{completionPct}% <span className="text-sm font-semibold text-neutral-600">({data.complete}/{data.campaign.target_population})</span></p>
      </div>
      <div role="progressbar" aria-label="Avance de encuestas completadas" aria-valuemin={0} aria-valuemax={100} aria-valuenow={completionPct} className="mt-2 h-3 overflow-hidden rounded-full bg-white">
       <div className="h-full rounded-full bg-orange-500 transition-all" style={{width:Math.min(100,completionPct)+"%"}}/>
      </div>
      <p className="mt-2 text-xs text-neutral-600">Incluyendo a quienes ya iniciaron y siguen en proceso: {startedPct}% ({data.complete+data.inProgress}/{data.campaign.target_population}).</p>
     </div>
     <button onClick={downloadDailyCut} className="rounded-xl border border-orange-200 bg-white px-4 py-3 text-sm font-bold text-orange-800">Descargar corte diario</button>
    </div>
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
  {mail&&<section className="rounded-3xl border border-orange-200 bg-white p-6 shadow-sm">
   <div className="flex flex-wrap items-start justify-between gap-4">
    <div><p className="text-xs font-black uppercase tracking-widest text-orange-600">FactorRH · Administración</p><h3 className="mt-2 text-xl font-black text-neutral-800">Gestión de envíos y lanzamiento de campaña</h3><p className="mt-2 max-w-3xl text-sm leading-6 text-neutral-600">Cada correo queda asociado a una liga real o a la liga de prueba. Los estados “aceptado” y “entregado” se registran por separado mediante eventos autenticados de Resend.</p></div>
    <span className={`rounded-full px-3 py-2 text-xs font-bold ${mail.providerReady?"bg-emerald-50 text-emerald-800":"bg-amber-50 text-amber-800"}`}>{mail.providerReady?"Resend listo":"Envíos bloqueados hasta verificar Resend"}</span>
   </div>
   <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
    {[[String(mail.authorized),"Participantes autorizados"],[String(mail.scheduled),"Correos programados"],[String(mail.accepted),"Correos enviados / aceptados"],[String(mail.delivered),"Correos entregados"],[String(mail.bounced),"Correos rebotados"],[String(mail.errors),"Errores de envío"],[String(mail.completed),"Encuestas contestadas"],[String(mail.pending),"Encuestas sin completar"],[`${mail.participation}%`,"Participación"]].map(([value,label])=><div className="rounded-2xl bg-neutral-50 p-4" key={label}><p className="text-2xl font-black text-neutral-800">{value}</p><p className="mt-1 text-xs text-neutral-600">{label}</p></div>)}
   </div>
   <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(300px,0.8fr)]">
    <div className="rounded-2xl border border-neutral-200 p-4">
     <h4 className="font-bold text-neutral-800">Programación de lanzamiento</h4>
     <p className="mt-1 text-sm text-neutral-600">Zona horaria: Guadalajara, Jalisco (America/Mexico_City). La programación se guarda en Resend y en el registro privado de la campaña.</p>
     <label className="mt-4 block text-sm font-semibold text-neutral-700">Fecha y hora local<input type="datetime-local" value={scheduleLocal} onChange={e=>setScheduleLocal(e.target.value)} className="mt-1 block w-full max-w-sm rounded-lg border border-neutral-300 px-3 py-2"/></label>
     {mail.schedule?.status==="scheduled"&&<p className="mt-3 text-sm text-emerald-800">Lanzamiento actual: {mail.schedule.scheduled_at?new Intl.DateTimeFormat("es-MX",{dateStyle:"long",timeStyle:"short",timeZone:"America/Mexico_City"}).format(new Date(mail.schedule.scheduled_at)):"sin fecha"} (Guadalajara)</p>}
     <div className="mt-4 flex flex-wrap gap-2">
      <button disabled={busy||!mail.providerReady||mail.authorized!==64||mail.addressedRecipients!==64||mail.distinctRecipients!==64||mail.excludedRecipients!==0||assigned!==64||data.campaign.status!=="open"||mail.schedule?.status==="cancelled"} onClick={()=>void mailAction(mail.schedule?.status==="scheduled"?"reschedule":"schedule")} className="rounded-lg bg-orange-600 px-4 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">{mail.schedule?.status==="scheduled"?"Modificar programación":mail.schedule?.status==="cancelled"?"Programación cancelada":"Programar 64 invitaciones"}</button>
      {mail.schedule?.status==="scheduled"&&<button disabled={busy} onClick={()=>void mailAction("cancel_schedule")} className="rounded-lg border border-red-200 px-4 py-3 text-sm font-bold text-red-700 disabled:opacity-40">Cancelar programación</button>}
      {mail.schedule?.status==="scheduled"&&<button disabled={busy||mail.pending===0} onClick={()=>void mailAction("send_campaign_now")} className="rounded-lg border border-neutral-300 px-4 py-3 text-sm font-bold text-neutral-800 disabled:opacity-40">Enviar campaña completa ahora</button>}
     </div>
     <p className="mt-3 text-xs leading-5 text-neutral-500">Validación actual: {mail.authorized}/64 ligas reales · {mail.addressedRecipients}/64 correos asignados · {mail.distinctRecipients}/64 correos únicos · {mail.excludedRecipients} personas excluidas encontradas. La liga de prueba queda fuera.</p>
    </div>
    <div className="rounded-2xl border border-neutral-200 p-4">
     <h4 className="font-bold text-neutral-800">Acciones de seguimiento</h4>
     <div className="mt-3 flex flex-wrap gap-2">
      <button disabled={busy||!mail.providerReady||!mail.testAvailable} onClick={()=>void mailAction("test")} className="rounded-lg bg-neutral-800 px-4 py-3 text-sm font-bold text-white disabled:opacity-40">Enviar correo de prueba a David</button>
      <button disabled={busy||!mail.providerReady||mail.schedule?.status!=="scheduled"||mail.pending===0} onClick={()=>void mailAction("remind_pending")} className="rounded-lg border border-neutral-300 px-4 py-3 text-sm font-bold disabled:opacity-40">Recordar solo a pendientes</button>
      <button disabled={busy||!mail.providerReady||mail.errors===0} onClick={()=>void mailAction("retry_failed")} className="rounded-lg border border-neutral-300 px-4 py-3 text-sm font-bold disabled:opacity-40">Reintentar fallidos</button>
     </div>
     <p className="mt-3 text-xs leading-5 text-neutral-500">Resend: {mail.domainVerified?"dominio verificado":"dominio pendiente de verificación"}. API key: {mail.providerConfigured?"configurada":"pendiente"}. Ninguna invitación real se enviará antes de autorizar y programar la campaña.</p>
    </div>
   </div>
   <details className="mt-4 rounded-2xl border border-neutral-200 p-3"><summary className="cursor-pointer text-sm font-bold text-neutral-700">Vista previa del correo</summary><iframe title="Vista previa de invitación Arrendamás" sandbox="" srcDoc={preview} className="mt-3 h-[620px] w-full rounded-xl border border-neutral-200 bg-neutral-100"/></details>
  </section>}
  <section className="rounded-3xl bg-white p-6 shadow-sm">
   <div className="flex flex-wrap items-center justify-between gap-3"><div>
   <h3 className="text-xl font-black text-neutral-800">3. Seguimiento de invitaciones</h3>
   <p className="mt-1 text-sm text-neutral-500">Estado actualizado automáticamente cada 30 segundos. Puedes localizar a quienes aún faltan y enviarles recordatorios sin ver su contenido de respuesta.</p></div>
   <button onClick={download} className="rounded-xl border border-neutral-300 px-4 py-3 text-sm font-bold">Exportar CSV privado</button>
   </div>
   <div className="mt-4 flex flex-wrap gap-2">
    {([["all","Todas"],["pending","Pendientes"],["in_progress","En proceso"],["completed","Contestadas"],["email_scheduled","Correo programado"],["email_failed","Correo fallido"]] as const).map(([key,label])=><button key={key} onClick={()=>setFilter(key)} className={"rounded-lg px-3 py-2 text-sm font-bold "+(filter===key?"bg-orange-600 text-white":"bg-neutral-100 text-neutral-700")}>{label}</button>)}
    <button onClick={()=>void refresh()} className="rounded-lg border border-neutral-200 px-3 py-2 text-sm font-bold">Actualizar</button>
   </div>
   <div className="mt-4 max-h-[540px] divide-y divide-neutral-100 overflow-y-auto">{shown.map((it,i)=><div key={it.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
    <div><p className="text-sm font-bold text-neutral-800">{it.name||"Liga sin asignar"} <span className="font-normal text-neutral-500">{it.email}</span></p>
    <p className={"text-xs "+(it.progressStatus==="completed"?"text-emerald-700":it.progressStatus==="in_progress"?"text-blue-700":"text-orange-700")}>{it.progressStatus==="completed"?"Encuesta contestada":it.progressStatus==="in_progress"?"Encuesta en proceso":"Encuesta pendiente"} · Correo: {mail?.jobsByInvite[it.id]?.status||"sin envío"}</p>{mail?.jobsByInvite[it.id]?.lastError&&<p className="text-xs text-red-700">{mail.jobsByInvite[it.id].lastError}</p>}</div>
    <div className="flex flex-wrap gap-2">
     <button disabled={!it.url} onClick={()=>void copy(it.url)} className="rounded-lg border border-neutral-300 px-3 py-2 text-xs font-bold disabled:opacity-40">Copiar liga</button>
     {mail?.jobsByInvite[it.id]?.status==="scheduled"&&it.status!=="completed"&&<button disabled={busy} onClick={()=>void mailAction("send_one_now",it.id)} className="rounded-lg bg-orange-50 px-3 py-2 text-xs font-bold text-orange-800 disabled:opacity-40">Enviar individual ahora</button>}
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
