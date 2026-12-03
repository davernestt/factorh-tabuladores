import {Suspense} from "react";
import SpecialSurveyForm from "./survey-form";
type Props={params:Promise<{token:string}>};
export default function SpecialSurveyPage(props:Props){
 return <Suspense fallback={<main className="min-h-screen bg-neutral-100 p-8 text-center text-neutral-600">Preparando acceso confidencial...</main>}><SurveyContent {...props}/></Suspense>;
}
async function SurveyContent({params}:Props){
 const {token}=await params;
 return <SpecialSurveyForm token={token}/>;
}
