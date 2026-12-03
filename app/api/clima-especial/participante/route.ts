import {NextResponse} from "next/server";
import {createAdminClient} from "@/lib/supabase/admin";
import {specialHash,specialOrigin} from "@/lib/clima/special-tokens";
const bad=(error:string,status=400)=>NextResponse.json({error},{status,headers:{"Cache-Control":"no-store"}});
const valid=(token:unknown)=>typeof token==="string"&&/^[A-Za-z0-9_-]{43}$/.test(token);
export async function GET(req:Request){
 const token=new URL(req.url).searchParams.get("token");
 if(!valid(token))return bad("Enlace inválido",404);
 const db=createAdminClient();
 const {data:invite}=await db.from("special_climate_invites")
 .select("id,campaign_id,is_test,status").eq("token_hash",specialHash(token!)).maybeSingle();
 if(!invite)return bad("Enlace no encontrado",404);
 const {data:campaign}=await db.from("special_climate_campaigns")
 .select("title,organization_label,status,consent_note").eq("id",invite.campaign_id).maybeSingle();
 if(!campaign)return bad("Campaña no disponible",404);
 if(invite.status==="completed")return NextResponse.json({completed:true},{headers:{"Cache-Control":"no-store"}});
 if(invite.status!=="pending"||campaign.status==="closed"||(!invite.is_test&&campaign.status!=="open"))
 return bad("Esta encuesta aún no está abierta o ha finalizado",409);
 const [q,d]=await Promise.all([
 db.from("special_climate_questions").select("position,rubric,attribute,prompt,kind,required").eq("campaign_id",invite.campaign_id).order("position"),
 db.from("special_climate_drafts").select("position,score,answer_text").eq("invite_id",invite.id).order("position")
 ]);
 if(q.error||d.error||q.data?.length!==114)return bad("Cuestionario incompleto; contacta a FactoRH",500);
 return NextResponse.json({title:campaign.title,organization:campaign.organization_label,
  consent:campaign.consent_note,isTest:invite.is_test,questions:q.data,draft:d.data,completed:false},
  {headers:{"Cache-Control":"no-store"}});
}
export async function POST(req:Request){
 if(!specialOrigin(req))return bad("Origen no permitido",403);
 if(Number(req.headers.get("content-length")||0)>150000)return bad("Respuesta demasiado larga",413);
 let body:{token?:string;action?:string;answers?:unknown};
 try{body=await req.json()}catch{return bad("Envío inválido")}
 if(!valid(body.token)||!["save","finish"].includes(body.action||"")||!Array.isArray(body.answers))
 return bad("Solicitud inválida");
 const db=createAdminClient();
 const {data,error}=await db.rpc("special_climate_save_draft",{
  p_token_hash:specialHash(body.token!),p_answers:body.answers
 });
 if(error)return bad("No se pudieron guardar las respuestas. "+error.message,409);
 if(body.action==="finish"){
  const result=await db.rpc("special_climate_finish",{p_token_hash:specialHash(body.token!)});
  if(result.error)return bad("No se pudo finalizar. "+result.error.message,409);
  return NextResponse.json({ok:true,completed:true,isTest:result.data?.is_test}, {headers:{"Cache-Control":"no-store"}});
 }
 return NextResponse.json({ok:true,saved:data?.saved||0},{headers:{"Cache-Control":"no-store"}});
}
