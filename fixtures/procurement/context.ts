// Synthetic input for the standalone preview and tests. Never imported by the Forge resolver.
import {discover,type Reader} from "../../src/backend/context.ts"
const cloud="00000000-0000-0000-0000-000000000000"
export const sampleQuery={issue:"DEMO-1",page:"501",amountField:"customfield_10001"}
export const variants=["review","below","removed","rest"] as const
export type Variant=typeof variants[number]
export function sampleContext(mode:Variant){
 const linked=mode!=="removed"
 const ok=async(data:unknown)=>({status:200,json:async()=>data})
 const linkedItem=(id:string,summary:string)=>({id,key:"DEMO-"+id,fields:{summary}})
 const security=linkedItem("3","Security review")
 const reader:Reader={
  origin:"fixture",
  issue:()=>ok({
    key:sampleQuery.issue,id:"1",fields:{project:{id:"10",key:"DEMO"},summary:"Purchase analytics licenses",updated:"fixture-"+mode,
    issuetype:{name:"Purchase request"},status:{name:"Finance approved"},customfield_10001:mode==="below"?12000:24000,
    issuelinks:[
     ...(linked?[{type:{inward:"is blocked by"},inwardIssue:security}]:[]),
     {type:{inward:"is reviewed by"},inwardIssue:linkedItem("2","Finance review")},
     {type:{outward:"blocks"},outwardIssue:linkedItem("4","Fulfillment")}
    ]},
    transitions:[{name:"Edit amount"},{name:"Issue order"}]
  }),
  graph:async()=>mode==="rest"?{status:403,json:async()=>({})}:ok({data:{jiraWorkItemHierarchy:{edges:linked?[{node:{id:"ari:cloud:jira:"+cloud+":issue/3",title:"Security review"}}]:[],pageInfo:{hasNextPage:false}}}}),
  page:()=>ok({id:sampleQuery.page,version:{number:2},title:"Procurement controls",body:{storage:{value:"<p>Purchases of $20,000 or more require security review. Approval must match the purchase revision.</p>"}}}),
  workflows:()=>ok({values:[{name:"Purchasing",transitions:[{name:"Issue order",validators:[]}]}]})
 }
 return discover(sampleQuery,cloud,reader)
}
