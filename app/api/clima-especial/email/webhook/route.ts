import {createHmac,timingSafeEqual} from "node:crypto";
import {NextResponse} from "next/server";
import {createAdminClient} from "@/lib/supabase/admin";

function verifySignature(raw:string,headers:Headers){
 const secret=process.env.RESEND_WEBHOOK_SECRET;
 const id=headers.get("svix-id"),timestamp=headers.get("svix-timestamp"),signature=headers.get("svix-signature");
 if(!secret||!id||!timestamp||!signature)return false;
 const seconds=Number(timestamp);
 if(!Number.isFinite(seconds)||Math.abs(Date.now()/1000-seconds)>300)return false;
 const key=Buffer.from(secret.replace(/^whsec_/,""),"base64");
 const expected=createHmac("sha256",key).update(`${id}.${timestamp}.${raw}`).digest("base64");
 return signature.split(" ").some(item=>{
  const [version,value]=item.split(",");
  if(version!=="v1"||!value)return false;
  const received=Buffer.from(value,"base64"),calculated=Buffer.from(expected,"base64");
  return received.length===calculated.length&&timingSafeEqual(received,calculated);
 });
}
export async function POST(req:Request){
 const raw=await req.text();
 if(raw.length>100000)return NextResponse.json({error:"Payload demasiado grande"},{status:413});
 if(!verifySignature(raw,req.headers))return NextResponse.json({error:"Firma inválida"},{status:401});
 let event:{type?:string;created_at?:string;data?:{email_id?:string;id?:string;tags?:Array<{name?:string;value?:string}>}};
 try{event=JSON.parse(raw);}catch{return NextResponse.json({error:"Payload inválido"},{status:400});}
 const eventId=req.headers.get("svix-id")!;
 const providerMessageId=event.data?.email_id||event.data?.id||null;
 const jobId=event.data?.tags?.find(tag=>tag.name==="job_id")?.value||null;
 const db=createAdminClient();
 const {error:insertError}=await db.from("special_climate_email_events").insert({provider_event_id:eventId,job_id:jobId,provider_message_id:providerMessageId,event_type:event.type||"unknown",occurred_at:event.created_at||new Date().toISOString()});
 if(insertError?.code==="23505")return NextResponse.json({ok:true,duplicate:true});
 if(insertError)return NextResponse.json({error:"No se pudo registrar el evento"},{status:500});
 const statusMap:Record<string,string>={
  "email.sent":"accepted","email.delivered":"delivered","email.bounced":"bounced",
  "email.failed":"failed","email.suppressed":"failed","email.delivery_delayed":"accepted"
 };
 const status=statusMap[event.type||""];
 if(status){
  let query=db.from("special_climate_email_jobs").update({status,last_event:event.type,updated_at:new Date().toISOString(),...(status==="delivered"?{delivered_at:new Date().toISOString()}:{}),...(status==="bounced"?{bounced_at:new Date().toISOString()}:{}),...(status==="failed"?{last_error:"Resend reportó un error de entrega."}:{})});
  if(jobId)query=query.eq("id",jobId);else if(providerMessageId)query=query.eq("provider_message_id",providerMessageId);else query=query.eq("id","00000000-0000-0000-0000-000000000000");
  const {error}=await query;
  if(error)return NextResponse.json({error:"No se pudo actualizar el estado"},{status:500});
 }
 return NextResponse.json({ok:true});
}
