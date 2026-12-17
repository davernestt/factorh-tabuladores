import Link from "next/link";
import {arrendamasQuestions,arrendamasOpenQuestions} from "@/lib/clima/especial-arrendamas";
import ArrendamasReport,{type SpecialAggregate} from "@/app/clima-especial/report-content";
const demoRows=arrendamasQuestions.map(q=>{const answers=Array.from({length:58},(_,i)=>{const roll=(i*37+q.n*17)%100;const favorable=48+(q.n*11)%41;return roll<favorable?(i%3===0?5:4):roll<favorable+10?3:(i%2===0?1:2);});return {position:q.n,rubric:q.r,attribute:q.a,prompt:q.q,score:Math.round((answers.reduce((a,b)=>a+b,0)/answers.length-1)*250)/10,favorability:Math.round(answers.filter(n=>n>=4).length*1000/answers.length)/10,answered:answers.length};});
const rubricNames=[...new Set(arrendamasQuestions.map(q=>q.r))];
const attrPairs=[...new Map<string,{rubric:string;name:string}>(arrendamasQuestions.map(q=>[q.r+"::"+q.a,{rubric:q.r,name:q.a}])).values()];
const avg=(rows:{score:number}[])=>Math.round(rows.reduce((a,x)=>a+x.score,0)/rows.length*10)/10;
const data:SpecialAggregate={
 suppressed:false,completed:58,target:68,authorized:64,capacity:80,
 rubrics:rubricNames.map(name=>({name,score:avg(demoRows.filter(q=>q.rubric===name)),responses:58})),
 attributes:attrPairs.map(a=>({...a,score:avg(demoRows.filter(q=>q.rubric===a.rubric&&q.attribute===a.name)),responses:58})),
 items:demoRows,openQuestions:arrendamasOpenQuestions.map(q=>({position:q.n,prompt:q.q,supplied:0}))
};
export default function PublicArrendamasDemoReport(){
 return <main className="min-h-screen bg-neutral-100 px-4 py-7">
  <style>{`@page{size:A4;margin:14mm 12mm}@media print{.no-print{display:none!important}html,body,main{background:white!important}article{box-shadow:none!important}}`}</style>
  <div className="no-print mx-auto mb-5 flex max-w-5xl flex-wrap items-center justify-between gap-2">
   <Link href="/demo-clima" className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-bold">← Demostraciones FactoRH</Link>
   <p className="text-sm font-semibold text-neutral-600">Para guardar PDF: Ctrl + P → Guardar como PDF → A4</p>
  </div>
  <ArrendamasReport data={data} demo={true}/>
 </main>;
}
