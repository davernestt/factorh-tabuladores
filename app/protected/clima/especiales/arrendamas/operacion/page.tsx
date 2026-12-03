import {Suspense} from "react";
import {redirect} from "next/navigation";
import Link from "next/link";
import {getCurrentAppUser} from "@/lib/app-auth";
import {getArrendamasCampaign} from "@/lib/clima/special-bootstrap";
import ArrendamasManager from "./manager";
export default function ArrendamasOperationPage(){return <Suspense fallback={<div className="p-8 text-neutral-500">Preparando campaña...</div>}><OperationContent/></Suspense>}
async function OperationContent(){
 const user=await getCurrentAppUser();
 if(!user||user.role!=="super_admin")redirect("/auth/login");
 try{await getArrendamasCampaign();}
 catch(e){return <main className="rounded-xl bg-red-50 p-8 text-red-700"><h1 className="text-xl font-bold">No se pudo preparar la campaña</h1><p className="mt-3">{e instanceof Error?e.message:"Error desconocido"}</p></main>}
 return <div className="space-y-6">
  <Link href="/protected/clima/especiales/arrendamas" className="font-bold text-orange-600">← Revisar cuestionario Arrendamás</Link>
  <ArrendamasManager/>
 </div>;
}