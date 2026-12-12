import {randomUUID} from "node:crypto";
import {NextResponse} from "next/server";
import {getCurrentAppUser} from "@/lib/app-auth";
import {createAdminClient} from "@/lib/supabase/admin";
import {specialHash,specialOrigin,specialToken} from "@/lib/clima/special-tokens";
import {SPECIAL_CLIMATE_FROM,specialClimateEmail} from "@/lib/clima/special-email";
import {SPECIAL_SLUG} from "@/lib/clima/special-bootstrap";

const CAMPAIGN_ID="f264bcce-a3c1-4a98-9f9a-9f2882d6636c";
const TEST_RECIPIENT="david@factorh.com.mx";
const SUBJECT="Arrendamás | Invitación a la Encuesta de Clima Laboral 2026";
const bad=(error:string,status=400)=>NextResponse.json({error},{status,headers:{"Cache-Control":"no-store"}});
type Job={id:string;invite_id:string;kind:"test"|"invitation"|"reminder";status:string;provider_message_id:string|null;idempotency_key:string;scheduled_at:string|null;recipient_override_email:string|null;attempts:number};
type Invite={id:string;campaign_id:string;is_test:boolean;status:string;token_hash:string};
type Recipient={invite_id:string;full_name:string;email:string};

async function admin(){const user=await getCurrentAppUser();return user?.role==="super_admin"?user:null;}
async function dbCampaign(){
 const db=createAdminClient();
 const {data,error}=await db.from("special_climate_campaigns").select("id,slug,title,status,capacity,target_population").eq("id",CAMPAIGN_ID).eq("slug",SPECIAL_SLUG).maybeSingle();
 if(error||!data)throw Error("No se encontró la campaña Arrendamás.");
 return {db,campaign:data};
}
function publicOrigin(){return (process.env.PUBLIC_APP_URL||"https://factorh-evaluaciones.vercel.app").replace(/\/$/,"");}
function linkFor(invite:Invite){
 const token=specialToken(invite.id);
 if(specialHash(token)!==invite.token_hash)throw Error("La liga guardada no coincide con su token. No se modificó la liga.");
 return `${publicOrigin()}/clima-especial/${token}`;
}
function safeProviderError(value:unknown){
 if(value&&typeof value==="object"&&"message" in value&&typeof (value as {message?:unknown}).message==="string")return String((value as {message:string}).message).slice(0,600);
 return "Resend no aceptó el envío.";
}
async function resend(path:string,method:"POST"|"PATCH",body?:unknown,key?:string){
 const apiKey=process.env.RESEND_API_KEY;
 if(!apiKey)throw Error("Falta configurar RESEND_API_KEY en Vercel.");
 const response=await fetch(`https://api.resend.com${path}`,{method,headers:{Authorization:`Bearer ${apiKey}`,"Content-Type":"application/json",...(key?{"Idempotency-Key":key}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw Error(safeProviderError(data));
 return data as {id?:string;data?:Array<{id:string}>};
}
async function setJob(db:ReturnType<typeof createAdminClient>,id:string,values:Record<string,unknown>){
 const {error}=await db.from("special_climate_email_jobs").update({...values,updated_at:new Date().toISOString()}).eq("id",id);
 if(error)throw Error(error.message);
}
async function loadEmailRecords(db:ReturnType<typeof createAdminClient>,campaignId:string,kind:"invitation"|"reminder"|"test"){
 const {data:jobs,error:jobError}=await db.from("special_climate_email_jobs").select("id,campaign_id,invite_id,kind,status,provider_message_id,idempotency_key,scheduled_at,recipient_override_email,attempts").eq("campaign_id",campaignId).eq("kind",kind).order("created_at");
 if(jobError)throw Error(jobError.message);
 const ids=[...new Set((jobs||[]).map(j=>j.invite_id))];
 if(!ids.length)return [] as Array<{job:Job;invite:Invite;recipient:Recipient|null}>;
 const [invitesResult,recipientsResult]=await Promise.all([
  db.from("special_climate_invites").select("id,campaign_id,is_test,status,token_hash").in("id",ids),
  db.from("special_climate_recipients").select("invite_id,full_name,email").in("invite_id",ids)
 ]);
 if(invitesResult.error||recipientsResult.error)throw Error(invitesResult.error?.message||recipientsResult.error?.message);
 const invites=new Map((invitesResult.data||[]).map(row=>[row.id,row as Invite]));
 const recipients=new Map((recipientsResult.data||[]).map(row=>[row.invite_id,row as Recipient]));
 return (jobs||[]).flatMap(row=>{const invite=invites.get(row.invite_id);return invite?[{job:row as Job,invite,recipient:recipients.get(row.invite_id)||null}]:[];});
}
async function deliverOne(db:ReturnType<typeof createAdminClient>,job:Job,invite:Invite,recipient:Recipient|null,scheduledAt:string|null){
 try{
  if(!invite.is_test&&(!recipient?.email||!recipient.full_name))throw Error("El destinatario no está asignado.");
  if(invite.is_test&&job.kind!=="test")throw Error("Las ligas de prueba no pueden entrar en envíos reales.");
  const email=job.kind==="test"?TEST_RECIPIENT:recipient!.email;
  const link=linkFor(invite);
  const content=specialClimateEmail(recipient?.full_name||"David",link);
  await setJob(db,job.id,{status:"sending",last_error:null,attempts:(job.attempts||0)+1});
  let result:{id?:string};
  if(job.provider_message_id){
   result=await resend(`/emails/${encodeURIComponent(job.provider_message_id)}`,"PATCH",{scheduled_at:scheduledAt});
   result.id=result.id||job.provider_message_id;
  }else{
   result=await resend("/emails","POST",{
    from:SPECIAL_CLIMATE_FROM,to:[email],subject:job.kind==="test"?`${SUBJECT} · PRUEBA`:SUBJECT,
    html:content.html,text:content.text,
    ...(scheduledAt?{scheduled_at:scheduledAt}:{}),
    tags:[{name:"campaign_id",value:invite.campaign_id},{name:"job_id",value:job.id},{name:"invite_id",value:invite.id},{name:"kind",value:job.kind}]
   },job.idempotency_key);
  }
  if(!result.id)throw Error("Resend respondió sin un identificador de correo.");
  await setJob(db,job.id,{status:scheduledAt?"scheduled":"accepted",provider_message_id:result.id,scheduled_at:scheduledAt,accepted_at:new Date().toISOString(),last_error:null});
  return {ok:true,id:job.id,providerId:result.id};
 }catch(error){
  const message=error instanceof Error?error.message:"Error de envío";
  await setJob(db,job.id,{status:"failed",last_error:message});
  return {ok:false,id:job.id,error:message};
 }
}
function validateDate(value:unknown){
 if(typeof value!=="string")throw Error("Indica la fecha y hora de lanzamiento.");
 const date=new Date(value);
 if(!Number.isFinite(date.getTime())||date.getTime()<=Date.now()||date.getTime()>Date.now()+30*24*60*60*1000)throw Error("La fecha debe estar en el futuro y dentro de los próximos 30 días.");
 return date.toISOString();
}

export async function GET(){
 if(!await admin())return bad("No autorizado",403);
 try{
  const {db,campaign}=await dbCampaign();
  const [scheduleResult,jobsResult,invitesResult]=await Promise.all([
   db.from("special_climate_email_schedules").select("id,status,scheduled_at,timezone,expected_recipients,updated_at,cancelled_at").eq("campaign_id",campaign.id).maybeSingle(),
   db.from("special_climate_email_jobs").select("id,invite_id,kind,status,provider_message_id,scheduled_at,last_error,created_at,updated_at").eq("campaign_id",campaign.id),
   db.from("special_climate_invites").select("id,is_test,status").eq("campaign_id",campaign.id).neq("status","revoked")
  ]);
  if(scheduleResult.error||jobsResult.error||invitesResult.error)throw Error(scheduleResult.error?.message||jobsResult.error?.message||invitesResult.error?.message);
  const realInvites=(invitesResult.data||[]).filter(i=>!i.is_test);
  const {data:recipients,error:recipientError}=realInvites.length?await db.from("special_climate_recipients").select("invite_id,full_name,email").in("invite_id",realInvites.map(i=>i.id)):{data:[],error:null};
  if(recipientError)throw Error(recipientError.message);
  const addressedRecipients=(recipients||[]).filter(r=>Boolean(r.email?.trim())).length;
  const distinctRecipients=new Set((recipients||[]).map(r=>r.email?.trim().toLowerCase()).filter(Boolean)).size;
  const excludedRecipients=(recipients||[]).filter(r=>["alberto martínez rubio","brenda judith montes cabrera"].includes(r.full_name.trim().toLowerCase())).length;
  const invitationJobs=(jobsResult.data||[]).filter(j=>j.kind==="invitation");
  const byInvite=Object.fromEntries(invitationJobs.map(j=>[j.invite_id,{status:j.status,lastError:j.last_error||null,scheduledAt:j.scheduled_at||null}]));
  const accepted=invitationJobs.filter(j=>["accepted","delivered","bounced"].includes(j.status)).length;
  const completed=realInvites.filter(i=>i.status==="completed").length;
  return NextResponse.json({campaign,schedule:scheduleResult.data||null,authorized:realInvites.length,addressedRecipients,distinctRecipients,excludedRecipients,
   scheduled:invitationJobs.filter(j=>j.status==="scheduled").length,accepted,delivered:invitationJobs.filter(j=>j.status==="delivered").length,
   bounced:invitationJobs.filter(j=>j.status==="bounced").length,errors:invitationJobs.filter(j=>j.status==="failed").length,
   completed,pending:realInvites.filter(i=>i.status==="pending").length,participation:realInvites.length?Math.round(completed*100/realInvites.length):0,
   jobsByInvite:byInvite,providerConfigured:Boolean(process.env.RESEND_API_KEY),domainVerified:process.env.RESEND_DOMAIN_VERIFIED==="true",providerReady:Boolean(process.env.RESEND_API_KEY)&&process.env.RESEND_DOMAIN_VERIFIED==="true",testAvailable:(invitesResult.data||[]).some(i=>i.is_test&&i.status==="pending"),reminders:(jobsResult.data||[]).filter(j=>j.kind==="reminder").length,
   lastEvents:(jobsResult.data||[]).map(j=>({status:j.status,kind:j.kind,updatedAt:j.updated_at})).slice(-20)
  },{headers:{"Cache-Control":"private, no-store"}});
 }catch(error){return bad(error instanceof Error?error.message:"No fue posible consultar el estado de correo",500);}
}

export async function POST(req:Request){
 if(!specialOrigin(req))return bad("Origen no permitido",403);
 const user=await admin();if(!user)return bad("No autorizado",403);
 if(Number(req.headers.get("content-length")||0)>20000)return bad("Solicitud demasiado grande",413);
 let body:{action?:string;scheduledAt?:string;inviteId?:string};
 try{body=await req.json();}catch{return bad("Solicitud inválida");}
 try{
  const {db,campaign}=await dbCampaign();
  if(body.action==="test"){
   if(process.env.RESEND_DOMAIN_VERIFIED!=="true")return bad("Resend aún no confirma el DNS del dominio factorh.com.mx.",409);
   const {data:invite,error}=await db.from("special_climate_invites").select("id,campaign_id,is_test,status,token_hash").eq("campaign_id",campaign.id).eq("is_test",true).eq("status","pending").maybeSingle();
   if(error||!invite)return bad("No existe una liga de prueba pendiente.",409);
   const {data:job,error:insertError}=await db.from("special_climate_email_jobs").insert({campaign_id:campaign.id,invite_id:invite.id,kind:"test",status:"queued",recipient_override_email:TEST_RECIPIENT,idempotency_key:`arrendamas-test-${randomUUID()}`,created_by:user.userId}).select("id,campaign_id,invite_id,kind,status,provider_message_id,idempotency_key,scheduled_at,recipient_override_email,attempts").single();
   if(insertError||!job)return bad(insertError?.message||"No se pudo registrar el correo de prueba",500);
   const result=await deliverOne(db,job as Job,invite as Invite,null,null);
   return result.ok?NextResponse.json({ok:true,status:"accepted",recipient:TEST_RECIPIENT},{headers:{"Cache-Control":"no-store"}}):bad(result.error||"No se pudo enviar la prueba",502);
  }
  if(body.action==="schedule"||body.action==="reschedule"){
   if(process.env.RESEND_DOMAIN_VERIFIED!=="true")return bad("Resend aún no confirma el DNS del dominio factorh.com.mx.",409);
   const scheduledAt=validateDate(body.scheduledAt);
   const {data:currentSchedule}=await db.from("special_climate_email_schedules").select("id,status,scheduled_at").eq("campaign_id",campaign.id).maybeSingle();
   if(body.action==="reschedule"){
    if(currentSchedule?.status!=="scheduled"||!currentSchedule.scheduled_at||new Date(currentSchedule.scheduled_at).getTime()<=Date.now())return bad("Solo se puede modificar una programación que aún no ha iniciado.",409);
    const {data:activeJobs,error:activeJobsError}=await db.from("special_climate_email_jobs").select("status").eq("campaign_id",campaign.id).eq("kind","invitation").in("status",["accepted","delivered","bounced"]);
    if(activeJobsError)return bad(activeJobsError.message,500);
    if((activeJobs||[]).length)return bad("La campaña ya inició; no se puede reprogramar un envío parcial.",409);
   }else if(currentSchedule?.status==="cancelled"){
    return bad("Esta programación ya fue cancelada en Resend y no se puede reactivar. Revisa la campaña antes de crear una nueva programación.",409);
   }
   const {data:schedule,error:scheduleError}=await db.rpc("special_climate_schedule_email_campaign",{p_campaign_id:campaign.id,p_scheduled_at:scheduledAt,p_created_by:user.userId});
   if(scheduleError||!schedule)return bad(scheduleError?.message||"No se pudo crear la programación",409);
   const {error:updateError}=await db.from("special_climate_email_schedules").update({scheduled_at:scheduledAt,status:"scheduled",expected_recipients:64,timezone:"America/Mexico_City",updated_at:new Date().toISOString(),cancelled_at:null}).eq("id",schedule);
   if(updateError)return bad(updateError.message,500);
   const rows=await loadEmailRecords(db,campaign.id,"invitation");
   const ready=rows.filter(x=>!x.invite.is_test&&x.invite.status==="pending"&&x.recipient?.email&&x.recipient.full_name);
   if(ready.length!==64)return bad("La lista cambió después de la verificación; no se enviaron correos.",409);
   const results=[] as Array<{ok:boolean;id:string;providerId?:string;error?:string}>;
   for(let start=0;start<ready.length;start+=4){
    const group=ready.slice(start,start+4);
    results.push(...await Promise.all(group.map(x=>deliverOne(db,x.job,x.invite,x.recipient,scheduledAt))));
   }
   const success=results.filter(x=>x.ok).length,failed=results.length-success;
   return NextResponse.json({ok:failed===0,scheduled:success,failed,expected:64},{status:failed?207:200,headers:{"Cache-Control":"no-store"}});
  }
  if(body.action==="cancel_schedule"){
   const rows=await loadEmailRecords(db,campaign.id,"invitation");
   const scheduled=rows.filter(x=>x.job.status==="scheduled"&&x.job.provider_message_id);
   const result=await Promise.all(scheduled.map(async x=>{try{await resend(`/emails/${encodeURIComponent(x.job.provider_message_id!)}/cancel`,"POST",{});await setJob(db,x.job.id,{status:"cancelled",last_error:null});return true;}catch(e){await setJob(db,x.job.id,{last_error:e instanceof Error?e.message:"No se pudo cancelar"});return false;}}));
   const cancelled=result.filter(Boolean).length,failed=result.length-cancelled;
   if(!failed){await db.from("special_climate_email_schedules").update({status:"cancelled",cancelled_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("campaign_id",campaign.id).eq("status","scheduled");}
   return NextResponse.json({ok:failed===0,cancelled,failed},{status:failed?207:200,headers:{"Cache-Control":"no-store"}});
  }
  if(body.action==="send_one_now"||body.action==="send_campaign_now"){
   const {data:schedule}=await db.from("special_climate_email_schedules").select("status").eq("campaign_id",campaign.id).maybeSingle();
   if(schedule?.status!=="scheduled")return bad("Primero programa y autoriza la campaña.",409);
   const rows=await loadEmailRecords(db,campaign.id,"invitation");
   const selected=body.action==="send_one_now"?rows.filter(x=>x.invite.id===body.inviteId):rows;
   const pending=selected.filter(x=>!x.invite.is_test&&x.invite.status==="pending"&&x.job.status==="scheduled"&&x.job.provider_message_id);
   if(body.action==="send_one_now"&&pending.length!==1)return bad("La invitación no está programada o ya fue contestada.",409);
   const now=new Date(Date.now()+120000).toISOString();
   const results=await Promise.all(pending.map(x=>deliverOne(db,x.job,x.invite,x.recipient,now)));
   const success=results.filter(x=>x.ok).length,failed=results.length-success;
   return NextResponse.json({ok:failed===0,scheduled:success,failed},{status:failed?207:200,headers:{"Cache-Control":"no-store"}});
  }
  if(body.action==="remind_pending"){
   const {data:schedule}=await db.from("special_climate_email_schedules").select("status").eq("campaign_id",campaign.id).maybeSingle();
   if(schedule?.status!=="scheduled")return bad("Los recordatorios requieren una campaña autorizada y programada.",409);
   const {data:invites,error}=await db.from("special_climate_invites").select("id,campaign_id,is_test,status,token_hash").eq("campaign_id",campaign.id).eq("is_test",false).eq("status","pending");
   if(error)return bad(error.message,500);
   const ids=(invites||[]).map(i=>i.id);
   if(!ids.length)return NextResponse.json({ok:true,scheduled:0,failed:0},{headers:{"Cache-Control":"no-store"}});
   const [recResult,priorResult]=await Promise.all([
    db.from("special_climate_recipients").select("invite_id,full_name,email").in("invite_id",ids),
    db.from("special_climate_email_jobs").select("invite_id").eq("campaign_id",campaign.id).eq("kind","reminder").gte("created_at",new Date(new Date().toISOString().slice(0,10)+"T00:00:00.000Z").toISOString())
   ]);
   if(recResult.error||priorResult.error)return bad(recResult.error?.message||priorResult.error?.message||"Consulta no disponible",500);
   const existing=new Set((priorResult.data||[]).map(j=>j.invite_id));
   const recipients=new Map((recResult.data||[]).map(r=>[r.invite_id,r as Recipient]));
   let created=0,failed=0;
   for(const invite of invites||[]){
    const recipient=recipients.get(invite.id);if(existing.has(invite.id)||!recipient?.email)continue;
    const key=`arrendamas-reminder-${new Date().toISOString().slice(0,10)}-${invite.id}`;
    const {data:job,error:insertError}=await db.from("special_climate_email_jobs").insert({campaign_id:campaign.id,invite_id:invite.id,kind:"reminder",status:"queued",idempotency_key:key,created_by:user.userId}).select("id,campaign_id,invite_id,kind,status,provider_message_id,idempotency_key,scheduled_at,recipient_override_email,attempts").single();
    if(insertError||!job){failed++;continue;}
    const result=await deliverOne(db,job as Job,invite as Invite,recipient,null);if(result.ok)created++;else failed++;
   }
   return NextResponse.json({ok:failed===0,scheduled:created,failed},{status:failed?207:200,headers:{"Cache-Control":"no-store"}});
  }
  if(body.action==="retry_failed"){
   const rows=await loadEmailRecords(db,campaign.id,"invitation");
   const failedRows=rows.filter(x=>x.job.status==="failed"&&!x.job.provider_message_id&&!x.invite.is_test&&x.invite.status==="pending");
   const results=[] as Array<{ok:boolean;id:string;providerId?:string;error?:string}>;
   for(let start=0;start<failedRows.length;start+=4){const group=failedRows.slice(start,start+4);results.push(...await Promise.all(group.map(x=>deliverOne(db,x.job,x.invite,x.recipient,x.job.scheduled_at))));}
   const success=results.filter(x=>x.ok).length,failed=results.length-success;
   return NextResponse.json({ok:failed===0,retried:success,failed},{status:failed?207:200,headers:{"Cache-Control":"no-store"}});
  }
  return bad("Acción no admitida.");
 }catch(error){return bad(error instanceof Error?error.message:"No fue posible completar la operación",500);}
}
