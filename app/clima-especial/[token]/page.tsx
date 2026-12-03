import SpecialSurveyForm from "./survey-form";
export default async function SpecialSurveyPage({params}:{params:Promise<{token:string}>}){
 const {token}=await params;
 return <SpecialSurveyForm token={token}/>;
}