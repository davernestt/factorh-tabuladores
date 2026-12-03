import {createHash,createHmac} from "node:crypto";

const validUuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const specialHash=(token:string)=>createHash("sha256").update(token).digest("hex");
export function specialToken(id:string){
 if(!validUuid.test(id))throw new Error("Identificador incorrecto");
 const key=process.env.C3_INVITE_SIGNING_KEY||process.env.SUPABASE_SECRET_KEY;
 if(!key||key.length<24)throw new Error("Clave de invitaciones no configurada");
 return createHmac("sha256",key).update("factorh:arrendamas:special:invite:v1:"+id.toLowerCase()).digest("base64url");
}
export function specialOrigin(req:Request){
 const origin=req.headers.get("origin");
 if(!origin)return true;
 try{return new URL(origin).host===new URL(req.url).host;}catch{return false;}
}
