export type Item={position:number;rubric:string;attribute:string;prompt:string;score:number;favorability:number;answered:number};
export type Group={name:string;score:number;responses:number};
export type SpecialAggregate={
 suppressed:boolean;completed:number;target:number;capacity?:number;authorized?:number;closedAt?:string|null;
 rubrics?:Group[];
 attributes?:Array<Group&{rubric:string}>;
 items?:Item[];
 openQuestions?:Array<{position:number;prompt:string;supplied:number}>;
};
export function validPercent(v:unknown):v is number{return typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=100;}
export function weighted(items:Item[], key:"score"|"favorability"):number|null{
 const valid=items.filter(i=>validPercent(i[key])&&Number.isFinite(i.answered)&&i.answered>0);
 const n=valid.reduce((s,i)=>s+i.answered,0);
 return n?valid.reduce((s,i)=>s+i[key]*i.answered,0)/n:null;
}
export function participation(completed:number,authorized?:number):number|null{
 return typeof authorized==="number"&&Number.isInteger(authorized)&&authorized>0&&Number.isInteger(completed)&&completed>=0&&completed<=authorized?100*completed/authorized:null;
}
export function ranked(items:Item[]){
 return items.filter(i=>validPercent(i.favorability)&&i.answered>0).slice().sort((a,b)=>b.favorability-a.favorability||a.position-b.position);
}
export function tier(v:number|null){
 if(v===null||!validPercent(v))return {label:"Sin dato",color:"#737373",bg:"#f5f5f5"};
 if(v>=85)return {label:"Fortaleza",color:"#167453",bg:"#e8f5eb"};
 if(v>=75)return {label:"Favorable",color:"#527a35",bg:"#edf4df"};
 if(v>=65)return {label:"Atención",color:"#946200",bg:"#fff4d7"};
 return {label:"Prioritario",color:"#a43e37",bg:"#fbe9e6"};
}
export function csvCell(v:unknown):string{
 const raw=String(v??"");
 const safe=/^[\s]*[=+\-@\t\r]/.test(raw)?"'"+raw:raw;
 return '"'+safe.replace(/"/g,'""')+'"';
}
export function makeCsv(items:Item[]):string{
 const rows:unknown[][]=[["Pregunta","Rubro","Atributo","Afirmación","Índice 0-100","Favorabilidad %","Respuestas válidas"],...items.map(i=>[i.position,i.rubric,i.attribute,i.prompt,validPercent(i.score)?i.score.toFixed(1):"",validPercent(i.favorability)?i.favorability.toFixed(1):"",i.answered])];
 return "\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n");
}
