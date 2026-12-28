import {Suspense} from "react";
import Link from "next/link";
import {redirect} from "next/navigation";
import {getCurrentAppUser} from "@/lib/app-auth";
import {createAdminClient} from "@/lib/supabase/admin";
import {SPECIAL_SLUG} from "@/lib/clima/special-bootstrap";
import ArrendamasReport,{type SpecialAggregate} from "@/app/clima-especial/report-content";
export default function ArrendamasFinalReport(){return <Suspense fallback={<div className="p-8 text-neutral-500">Preparando reporte...</div>}><FinalReportContent/></Suspense>}
async function FinalReportContent(){
 const user=await getCurrentAppUser();
 if(!user||user.role!=="super_admin")redirect("/auth/login");
 const db=createAdminClient();
 const {data:campaign}=await db.from("special_climate_campaigns").select("id,status,updated_at").eq("slug",SPECIAL_SLUG).maybeSingle();
 if(!campaign)return <main className="p-8">La campaña no ha sido creada.</main>;
 const {data,error}=await db.rpc("special_climate_aggregate",{p_campaign_id:campaign.id});
 if(error)return <main className="p-8 text-red-700">Error al generar informe agregado.</main>;
 const report=data as SpecialAggregate;
 if(campaign.status!=="closed"||report.suppressed||report.completed<5)return <main className="mx-auto max-w-xl rounded-3xl bg-white p-8">
  <h1 className="text-2xl font-black">Reporte aún protegido</h1>
  <p className="mt-4 text-neutral-600">Para liberar resultados reales, la campaña debe estar cerrada y contener por lo menos cinco cuestionarios reales completos.</p>
  <p className="mt-2 text-sm text-neutral-500">Encuestas completas actuales: {report.completed}</p>
  <Link href="/protected/clima/especiales/arrendamas/operacion" className="mt-5 inline-block font-bold text-orange-600">Volver al control de Arrendamás</Link>
 </main>;
 // The authorized audience is the reconciled 64-person roster, not the original planned 68 or 80 slots.
 // Read only the assigned IDs and email addresses server-side; no recipient detail leaves this page.
 const {data:invites,error:inviteError}=await db.from("special_climate_invites").select("id,status").eq("campaign_id",campaign.id).eq("is_test",false).neq("status","revoked");
 const ids=(invites||[]).map(i=>i.id);
 const {data:recipients,error:recipientError}=ids.length?await db.from("special_climate_recipients").select("invite_id,email").in("invite_id",ids):{data:[],error:null};
 const assigned=(recipients||[]).filter(r=>typeof r.email==="string"&&r.email.trim().length>0);
 const assignedIds=new Set(assigned.map(r=>r.invite_id));
 const uniqueEmails=new Set(assigned.map(r=>String(r.email).trim().toLowerCase()));
 const completedInvites=(invites||[]).filter(i=>i.status==="completed");
 const authorized=!inviteError&&!recipientError&&assigned.length===64&&assignedIds.size===64&&uniqueEmails.size===64&&completedInvites.length===report.completed&&completedInvites.every(i=>assignedIds.has(i.id))?64:undefined;
 // Refuse to show an implausible participation rate when the roster cannot be reconciled.
 return <main className="min-h-screen bg-neutral-100 px-4 py-7">
  <style>{`@page{size:A4;margin:14mm 12mm}@media print{.no-print{display:none!important}html,body,main{background:white!important}article{box-shadow:none!important}}`}</style>
  <div className="no-print mx-auto mb-5 flex max-w-5xl flex-wrap items-center justify-between gap-3">
   <Link href="/protected/clima/especiales/arrendamas/operacion" className="rounded-lg bg-white px-4 py-2 font-bold">← Operación</Link>
   <span className="text-sm text-neutral-600">Guardar reporte: Ctrl + P → Guardar como PDF</span>
  </div>
  <ArrendamasReport data={{suppressed:false,completed:report.completed,target:report.target,authorized,closedAt:campaign.updated_at,rubrics:report.rubrics?.map(({name,score,responses})=>({name,score,responses})),attributes:report.attributes?.map(({name,rubric,score,responses})=>({name,rubric,score,responses})),items:report.items?.map(({position,rubric,attribute,prompt,score,favorability,answered})=>({position,rubric,attribute,prompt,score,favorability,answered}))}} demo={false}/>
 </main>;
}