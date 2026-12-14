import {randomUUID} from "node:crypto";
import {NextResponse} from "next/server";
import {getCurrentAppUser} from "@/lib/app-auth";
import {createAdminClient} from "@/lib/supabase/admin";
import {specialHash,specialOrigin,specialToken} from "@/lib/clima/special-tokens";
import {SPECIAL_SLUG} from "@/lib/clima/special-bootstrap";

async function admin(){
 const user=await getCurrentAppUser();
 return !!user&&user.role==="super_admin";
}
async function loadCampaign(){
 const db=createAdminClient();
 const {data:campaign,error}=await db.from("special_climate_campaigns")
  .select("id,slug,title,status,capacity,target_population").eq("slug",SPECIAL_SLUG).maybeSingle();
 if(error||!campaign)throw new Error("Abre primero la pantalla de operación para preparar la campaña.");
 return {db,campaign};
}
const bad=(error:string,status=400)=>NextResponse.json({error},{status,headers:{"Cache-Control":"no-store"}});
export async function GET(req:Request){
 if(!await admin())return bad("No autorizado",403);
 try{
  const {db,campaign}=await loadCampaign();
  const [inv,rec,sub]=await Promise.all([
   db.from("special_climate_invites").select("id,token_hash,is_test,status,created_at,completed_at").eq("campaign_id",campaign.id).neq("status","revoked").order("created_at"),
   db.from("special_climate_recipients").select("invite_id,full_name,email"),
   db.from("special_climate_submissions").select("id,is_test").eq("campaign_id",campaign.id)
  ]);
  if(inv.error||rec.error||sub.error)throw Error(inv.error?.message||rec.error?.message||sub.error?.message);
  const realPendingIds=(inv.data||[]).filter(row=>!row.is_test&&row.status!=="completed").map(row=>row.id);
  const draftsResult=realPendingIds.length
   ?await db.from("special_climate_drafts").select("invite_id").in("invite_id",realPendingIds)
   :{data:[],error:null};
  if(draftsResult.error)throw Error(draftsResult.error.message);
  const draftInvites=new Set((draftsResult.data||[]).map(row=>row.invite_id));
  const recipientById=new Map((rec.data||[]).map(r=>[r.invite_id,r]));
  const links=(inv.data||[]).map(row=>{
   const token=specialToken(row.id);
   const rec=recipientById.get(row.id);
   return {
    id:row.id,isTest:row.is_test,status:row.status,
    progressStatus:row.status==="completed"?"completed":!row.is_test&&draftInvites.has(row.id)?"in_progress":"pending",
    name:rec?.full_name||"",email:rec?.email||"",
    url:specialHash(token)===row.token_hash?new URL("/clima-especial/"+token,req.url).toString():null
   };
  });
  const complete=links.filter(x=>!x.isTest&&x.progressStatus==="completed").length;
  const inProgress=links.filter(x=>!x.isTest&&x.progressStatus==="in_progress").length;
  const pending=links.filter(x=>!x.isTest&&x.progressStatus==="pending").length;
  const names=links.filter(x=>!x.isTest&&x.email).length;
  const testDone=(sub.data||[]).filter(x=>x.is_test).length;
  return NextResponse.json({campaign,links,complete,inProgress,pending,names,testDone}, {headers:{"Cache-Control":"private, no-store"}});
 }catch(e){return bad(e instanceof Error?e.message:"Consulta no disponible",500)}
}
export async function POST(req:Request){
 if(!specialOrigin(req))return bad("Origen no permitido",403);
 if(!await admin())return bad("No autorizado",403);
 if(Number(req.headers.get("content-length")||0)>180000)return bad("Archivo demasiado grande",413);
 let body:{action?:string;records?:Array<{name:string;email:string}>};
 try{body=await req.json()}catch{return bad("Formato inválido")}
 try{
  const {db,campaign}=await loadCampaign();
  if(body.action==="new_test"){
   if(campaign.status==="closed")return bad("Campaña cerrada",409);
   const id=randomUUID();
   const created=await db.rpc("special_climate_create_invites",{
    p_campaign_id:campaign.id,p_records:[{id,hash:specialHash(specialToken(id)),test:true}]
   });
   if(created.error)throw Error(created.error.message);
   return NextResponse.json({ok:true});
  }
  if(body.action==="close"){
   if(campaign.status!=="open")return bad("Solo puede cerrarse una campaña abierta",409);
   const result=await db.from("special_climate_submissions").select("id",{count:"exact",head:true})
    .eq("campaign_id",campaign.id).eq("is_test",false);
   if(result.error)throw Error(result.error.message);
   if((result.count||0)<5)return bad("Se requieren al menos cinco encuestas reales completas para emitir el informe final",409);
   const closed=await db.from("special_climate_campaigns").update({status:"closed",updated_at:new Date().toISOString()})
    .eq("id",campaign.id).eq("status","open").select("id").maybeSingle();
   if(closed.error||!closed.data)throw Error("No se pudo cerrar la campaña");
   return NextResponse.json({ok:true});
  }
  if(body.action==="activate"){
   if(campaign.status!=="draft")return bad("La campaña ya no está en borrador",409);
   const result=await db.from("special_climate_campaigns").update({status:"open",updated_at:new Date().toISOString()})
   .eq("id",campaign.id).eq("status","draft").select("id").maybeSingle();
   if(result.error||!result.data)throw Error("No se pudo abrir la campaña");
   return NextResponse.json({ok:true});
  }
  if(body.action==="assign"){
   if(campaign.status==="closed")return bad("Campaña cerrada",409);
   const records=body.records||[];
   if(!Array.isArray(records)||records.length<1||records.length>80)return bad("Se requiere una lista de 1 a 80 personas");
   const cleaned=records.map(x=>({name:String(x.name||"").trim(),email:String(x.email||"").trim().toLowerCase()}));
   if(cleaned.some(x=>x.name.length<2||x.name.length>180||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.email)||x.email.length>320))return bad("Revisa nombres y correos");
   if(new Set(cleaned.map(x=>x.email)).size!==cleaned.length)return bad("Hay correos duplicados");
   const [invs,old]=await Promise.all([
    db.from("special_climate_invites").select("id,status").eq("campaign_id",campaign.id).eq("is_test",false).neq("status","revoked").order("created_at"),
    db.from("special_climate_recipients").select("invite_id")
   ]);
   if(invs.error||old.error)throw Error(invs.error?.message||old.error?.message);
   const slots=(invs.data||[]).filter(x=>x.status==="pending");
   if(records.length>slots.length)return bad("No hay suficientes ligas pendientes para asignar",409);
   const occupied=new Set((old.data||[]).map(x=>x.invite_id));
   const available=slots.filter(x=>!occupied.has(x.id));
   if(records.length>available.length)return bad("Hay menos ligas libres que participantes. Consulta las asignaciones actuales.",409);
   const assigned=cleaned.map((x,i)=>({invite_id:available[i].id,full_name:x.name,email:x.email}));
   const write=await db.from("special_climate_recipients").insert(assigned);
   if(write.error)throw Error(write.error.message);
   return NextResponse.json({ok:true,assigned:assigned.length});
  }
  return bad("Acción no admitida");
 }catch(e){return bad(e instanceof Error?e.message:"No fue posible completar la operación",500)}
}
