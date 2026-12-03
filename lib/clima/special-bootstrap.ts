import "server-only";
import {randomUUID} from "node:crypto";
import {createAdminClient} from "@/lib/supabase/admin";
import {arrendamasQuestions,arrendamasOpenQuestions} from "@/lib/clima/especial-arrendamas";
import {specialHash,specialToken} from "@/lib/clima/special-tokens";

export const SPECIAL_SLUG="arrendamas-clima-2026";
export async function getArrendamasCampaign(){
 const db=createAdminClient();
 let {data:campaign,error}=await db.from("special_climate_campaigns").select("*").eq("slug",SPECIAL_SLUG).maybeSingle();
 if(error)throw new Error("Error de consulta: "+error.message);
 if(!campaign){
  const created=await db.from("special_climate_campaigns").upsert({
   slug:SPECIAL_SLUG,title:"Encuesta de Clima Laboral · Arrendamás",
   organization_label:"Arrendamás",target_population:68,capacity:80,status:"draft"
  },{onConflict:"slug",ignoreDuplicates:true}).select("*").maybeSingle();
  if(created.error)throw new Error("Error creando campaña: "+created.error.message);
  campaign=created.data||(await db.from("special_climate_campaigns").select("*").eq("slug",SPECIAL_SLUG).single()).data;
 }
 if(!campaign)throw new Error("No se encontró la campaña Arrendamás");
 const cid=campaign.id as string;
 const {count:questionCount,error:questionError}=await db.from("special_climate_questions")
 .select("position",{count:"exact",head:true}).eq("campaign_id",cid);
 if(questionError)throw new Error("No se pudieron verificar las preguntas");
 if(questionCount!==114){
  if(questionCount&&questionCount>0)throw new Error("El banco tiene "+questionCount+" preguntas; se requieren 114. No se modificarán automáticamente");
  const rows=[
   ...arrendamasQuestions.map(q=>({campaign_id:cid,position:q.n,rubric:q.r,attribute:q.a,prompt:q.q,kind:"likert",required:true})),
   ...arrendamasOpenQuestions.map(q=>({campaign_id:cid,position:q.n,rubric:"Comentarios abiertos",attribute:"",prompt:q.q,kind:"open",required:false}))
  ];
  if(rows.length!==114||new Set(rows.map(q=>q.position)).size!==114)throw new Error("Banco de preguntas inconsistente");
  const insert=await db.from("special_climate_questions").upsert(rows,{onConflict:"campaign_id,position"});
  if(insert.error)throw new Error("No se pudieron guardar las 114 preguntas: "+insert.error.message);
 }
 const {data:existing,error:inviteError}=await db.from("special_climate_invites")
 .select("id,is_test").eq("campaign_id",cid).neq("status","revoked");
 if(inviteError)throw new Error("No se pueden consultar las ligas");
 const realCount=(existing||[]).filter(x=>!x.is_test).length;
 const testCount=(existing||[]).filter(x=>x.is_test).length;
 const create=async(count:number,isTest:boolean)=>{
  if(count<=0)return;
  const records=Array.from({length:count},()=>{
   const id=randomUUID();return {id,hash:specialHash(specialToken(id)),test:isTest};
  });
  const {error}=await db.rpc("special_climate_create_invites",{p_campaign_id:cid,p_records:records});
  if(error)throw new Error("No se pudieron preparar las ligas: "+error.message);
 };
 if(realCount===0)await create(80,false);
 if(testCount===0)await create(1,true);
 return {...campaign,id:cid};
}
