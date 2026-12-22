export type AgentTaskInput = { agentKey:string; agentName:string; title:string; instruction:string; context:Record<string,unknown> };
export type AgentTaskResult = { summary:string; analysis:string; draft:string; recommendations:string[]; missing_information:string[]; proposed_subtasks:Array<{agent_key:string;title:string;instruction:string}> };
type Row=Record<string,unknown>;
const rows=(data:Record<string,unknown>,key:string):Row[]=>Array.isArray(data[key])?(data[key] as unknown[]).filter((x):x is Row=>Boolean(x)&&typeof x==="object"): [];
const s=(row:Row,key:string):string=>String(row[key]??"");
const n=(value:unknown):number=>{const parsed=typeof value==="number"?value:Number(value);return Number.isFinite(parsed)?parsed:0;};
const date=(value:unknown):number=>{const parsed=Date.parse(String(value??""));return Number.isFinite(parsed)?parsed:0;};
const age=(value:unknown,now:number):number=>date(value)?Math.max(0,Math.floor((now-date(value))/86400000)):0;
const inr=(value:number):string=>"₹"+Math.round(value).toLocaleString("en-IN");
const counts=(items:Row[],key:string):string[]=>{const map=new Map<string,number>();for(const item of items){const label=s(item,key)||"unknown";map.set(label,(map.get(label)||0)+1);}return [...map.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([key,count])=>"- "+key+": "+count);};
const out=(summary:string,analysis:string,draft:string,recommendations:string[],missing:string[]=[]):AgentTaskResult=>({summary,analysis,draft,recommendations,missing_information:missing,proposed_subtasks:[]});

/** Deterministic, read-only workflows. This module has no database, network, or AI dependencies. */
export function evaluateLadoAgentTask(input:AgentTaskInput,now=Date.now()):AgentTaskResult{
 const d=input.context;
 switch(input.agentKey){
 case "central-manager":{
  const agents=rows(d,"agent_status"),tasks=rows(d,"task_status"),orders=rows(d,"order_status");
  const disabled=agents.filter(x=>x.enabled!==true),notReady=agents.filter(x=>x.runtime_ready!==true);
  const open=tasks.filter(x=>["queued","running","needs_approval","failed"].includes(s(x,"status"))).reduce((sum,x)=>sum+n(x.count),0);
  const inventory=rows(d,"inventory_summary")[0]||{},returns=rows(d,"returns_status"),batches=rows(d,"batch_status")[0]||{};
  const proposals:Array<{agent_key:string;title:string;instruction:string}>=[];
  if(orders.some(x=>s(x,"status")==="pending_confirmation"&&n(x.count)>0)) proposals.push({agent_key:"order-manager",title:"Review pending confirmation orders",instruction:"Review pending confirmation order exceptions using the recent read-only order snapshot. Identify stale orders and list evidence required; do not contact customers or change order status."});
  if(n(inventory.out_of_stock)>0||n(inventory.low_stock)>0) proposals.push({agent_key:"inventory-manager",title:"Review low and out-of-stock variants",instruction:"Identify active variants with zero or low stock. Report SKU, current quantity and owner-reviewed replenishment priorities. Do not change stock."});
  if(returns.some(x=>!["resolved","rejected","closed","refunded"].includes(s(x,"status"))&&n(x.count)>0)) proposals.push({agent_key:"returns-manager",title:"Review unresolved return requests",instruction:"Summarise unresolved return status and reason groups. Identify policy evidence required; do not approve returns, refund or restock."});
  if(n(batches.unapproved_batches)>0) proposals.push({agent_key:"quality-compliance",title:"Review unapproved product batches",instruction:"Check batch documentation and list unapproved batches requiring quality review. Do not approve or release any batch."});
  const summary="Central health check: "+agents.length+" registered agents; "+disabled.length+" disabled; "+notReady.length+" not ready; "+open+" open/failed tasks; "+proposals.length+" specialist proposal(s).";
  const evaluated=out(summary,["Agent readiness:",...agents.map(x=>"- "+s(x,"agent_key")+": enabled="+String(x.enabled)+", ready="+String(x.runtime_ready)),"Task pipeline:",...tasks.map(x=>"- "+s(x,"status")+": "+n(x.count)),"Order pipeline:",...orders.map(x=>"- "+s(x,"status")+": "+n(x.count)),"Inventory:", "- out of stock: "+n(inventory.out_of_stock),"- low stock: "+n(inventory.low_stock),"Returns:",...returns.map(x=>"- "+s(x,"status")+": "+n(x.count)),"Unapproved batches: "+n(batches.unapproved_batches)].join("\n"),
   "Read-only orchestration report. Any specialist proposals remain blocked until separately approved by the owner.",
   [...(disabled.length?["Owner review required for "+disabled.length+" disabled agents."]:[]),...(notReady.length?["Runtime readiness missing for "+notReady.length+" agents."]:[]),...(proposals.length?["Central Manager identified "+proposals.length+" specialist follow-up task(s)."]:[]),...(open?["Review the open/failed task queue and approvals."]:[])],agents.length?[]:["Agent registry snapshot was empty."]);
  evaluated.proposed_subtasks=proposals;
  return evaluated;
 }
 case "order-manager":{
  const orders=rows(d,"recent_orders"),pending=orders.filter(x=>s(x,"status")==="pending_confirmation"),stale=pending.filter(x=>age(x.created_at,now)>=2);
  const total=pending.reduce((sum,x)=>sum+n(x.total_inr),0);
  return out(orders.length+" recent orders checked; "+pending.length+" pending confirmation ("+inr(total)+"); "+stale.length+" pending for at least two days.",
   ["Statuses:",...counts(orders,"status"),"Pending orders:",...pending.map(x=>"- "+s(x,"order_number")+" | "+inr(n(x.total_inr))+" | "+s(x,"payment_method")+" | "+age(x.created_at,now)+" day(s)")].join("\n"),
   "Read-only order exception report. No payment, order status, customer or inventory record was changed.",
   [...(stale.length?["Escalate "+stale.length+" stale pending-confirmation orders for owner review."]:[]),...(pending.length?["Verify payment and customer confirmation evidence before fulfilment."]:["No pending-confirmation orders in this recent-order sample."])],orders.length?[]:["No recent orders returned; this does not prove the full order table is empty."]);
 }
 case "inventory-manager":{
  const items=rows(d,"inventory"),zero=items.filter(x=>n(x.stock_qty)<=0),low=items.filter(x=>n(x.stock_qty)>0&&n(x.stock_qty)<=5),affected=items.filter(x=>n(x.stock_qty)<=5);
  return out(items.length+" active variants checked; "+zero.length+" out of stock; "+low.length+" at low stock (1–5).",
   affected.map(x=>"- "+s(x,"name_en")+" / "+s(x,"label")+" ("+s(x,"sku")+"): "+n(x.stock_qty)+" units").join("\n")||"No low-stock variants found.",
   "Read-only stock exceptions. No inventory quantity or purchase record was changed.",
   [...(zero.length?["Verify physical stock for "+zero.length+" zero-stock variants."]:[]),...(low.length?["Prepare owner-reviewed replenishment decisions for "+low.length+" low-stock variants."]:["No low-stock exception found."])],items.length?[]:["No active variants returned."]);
 }
 case "customer-support":{
  const knowledge=rows(d,"published_knowledge"),products=rows(d,"published_products");
  const query=String((d as Record<string,unknown>).customer_question??input.instruction).toLowerCase();
  const matches=knowledge.filter(x=>{
    const patterns=s(x,"question_patterns").split("|").map(pattern=>pattern.trim().toLowerCase()).filter(pattern=>pattern.length>2);
    return patterns.some(pattern=>{
      if(query.includes(pattern))return true;
      const terms=pattern.split(/\s+/).filter(term=>term.length>2);
      return terms.length>=2&&terms.every(term=>query.includes(term));
    });
  }).slice(0,3);
  const answer=matches.map(x=>s(x,"title")+": "+s(x,"answer")).join("\n\n");
  return out(matches.length?"Found "+matches.length+" exact published knowledge match(es).":"Loaded "+knowledge.length+" approved knowledge entries and "+products.length+" products; no exact pattern matched.",
   matches.map(x=>"- "+s(x,"category")+" / "+s(x,"title")).join("\n")||"No published question pattern matched.",
   answer||"No customer-facing answer was generated. Refer the question for owner review or request separately approved AI interpretation.",
   matches.length?["Check that the approved answer fits the customer's exact situation before sending."]:["Do not invent policy or product facts; review the approved knowledge base."],matches.length?[]:["No exact published knowledge match found."]);
 }
 case "customer-follow-up":{
  const consent=rows(d,"contact_consent_aggregates"),wait=rows(d,"waitlist_status_aggregates");
  const yes=consent.filter(x=>x.whatsapp_opt_in===true).reduce((a,x)=>a+n(x.customer_count),0),other=consent.filter(x=>x.whatsapp_opt_in!==true).reduce((a,x)=>a+n(x.customer_count),0);
  return out("Consent summary: "+yes+" opted-in profiles; "+other+" not opted-in/unknown; "+wait.reduce((a,x)=>a+n(x.entry_count),0)+" waitlist entries.",
   ["Consent:",...consent.map(x=>"- opted_in="+String(x.whatsapp_opt_in)+": "+n(x.customer_count)),"Waitlist:",...counts(wait,"status")].join("\n"),
   "Consent-aware outreach readiness report only. No personal contact details were loaded and no message was sent.",
   ["Only use verified, purpose-specific consent before outreach.","Exclude opted-out and unknown-consent profiles from WhatsApp campaigns."],consent.length||wait.length?[]:["No consent or waitlist aggregates returned."]);
 }
 case "marketing-manager":{
  const weeks=rows(d,"weekly_order_aggregates"),popular=rows(d,"popular_order_items");
  return out("Marketing snapshot: "+weeks.length+" weekly periods and "+popular.length+" popular item rows; "+(weeks[0]?n(weeks[0].order_count):0)+" orders in latest returned week.",
   ["Weekly orders:",...weeks.map(x=>"- "+s(x,"week")+": "+n(x.order_count)+" orders, "+inr(n(x.order_total_inr))),"Popular products:",...popular.map(x=>"- "+s(x,"item_title")+": "+n(x.quantity_ordered)+" units")].join("\n"),
   "Evidence-based campaign measurement brief. No campaign was published and no spend was initiated.",
   ["Compare order trends and product demand before committing budget.","Use only approved product facts; do not invent health or certification claims."],weeks.length?[]:["No weekly order aggregates returned."]);
 }
 case "social-media-manager":{
  const products=rows(d,"published_products"),content=rows(d,"published_site_content");
  return out("Social content source audit: "+products.length+" published products and "+content.length+" published content records.",
   products.map(x=>"- "+s(x,"name_en")+": "+(s(x,"production_method")||"production method not recorded")).join("\n")||"No approved product facts available.",
   "Original social copy is not generated in deterministic mode. This report identifies approved source facts for a separately AI-approved creative task.",
   ["Build calendars from verified product and process facts.","Require owner approval before scheduling or publishing."],products.length?[]:["No published product facts available."]);
 }
 case "seo-manager":{
  const products=rows(d,"public_catalogue"),content=rows(d,"published_content_titles"),short=products.filter(x=>s(x,"description_en").trim().length<80);
  return out(products.length+" product pages and "+content.length+" published titles checked; "+short.length+" descriptions shorter than 80 characters.",
   ["Short descriptions:",...short.map(x=>"- "+s(x,"slug")+": "+(s(x,"description_en")||"(empty)")),"Published titles:",...content.map(x=>"- "+s(x,"content_key")+": "+s(x,"title"))].join("\n"),
   "SEO content-quality audit only. No metadata, URLs or published content were changed.",
   ["Review short descriptions for factual detail and search intent.","Use Search Console evidence before claiming ranking gains."],products.length?[]:["No active product catalogue returned."]);
 }
 case "sales-manager":{
  const b2b=rows(d,"b2b_enquiry_aggregates"),corp=rows(d,"corporate_enquiry_aggregates");
  const open=b2b.filter(x=>!["closed","rejected","completed"].includes(s(x,"status"))).reduce((a,x)=>a+n(x.enquiry_count),0);
  const qty=b2b.reduce((a,x)=>a+n(x.requested_quantity),0);
  return out("Sales pipeline: "+open+" open B2B enquiries; "+corp.reduce((a,x)=>a+n(x.enquiry_count),0)+" corporate enquiries; "+qty+" numeric requested units.",
   ["B2B:",...b2b.map(x=>"- "+s(x,"status")+": "+n(x.enquiry_count)+" enquiries, "+n(x.requested_quantity)+" units"),"Corporate:",...counts(corp,"status")].join("\n"),
   "Pipeline prioritisation report only. No lead records changed and no follow-up was sent.",
   ["Prioritise open enquiries with verified delivery dates and feasible quantities.","Confirm stock and commercial terms before commitments."],b2b.length||corp.length?[]:["No enquiry aggregates returned."]);
 }
 case "product-manager":{
  const products=rows(d,"catalogue"),incomplete=products.filter(x=>!s(x,"description_en").trim()||!s(x,"storage_instructions").trim()||!s(x,"production_method").trim());
  return out("Catalogue audit: "+products.length+" product/variant rows; "+incomplete.length+" rows missing at least one key product fact.",
   products.map(x=>"- "+s(x,"slug")+" / "+s(x,"sku")+": stock="+n(x.stock_qty)+", price="+inr(n(x.price_inr))).join("\n")||"No catalogue rows.",
   "Product data-quality report only. No catalogue field, price or stock quantity was changed.",
   ["Review missing descriptions, production methods and storage instructions.","Require owner approval for product copy and all price changes."],products.length?[]:["No active catalogue rows returned."]);
 }
 case "shipping-manager":{
  const fulfil=rows(d,"fulfilment_status"),payments=rows(d,"payment_status");
  const open=fulfil.filter(x=>!["delivered","cancelled","refunded"].includes(s(x,"status"))).reduce((a,x)=>a+n(x.order_count),0);
  return out("Fulfilment snapshot: "+open+" orders in non-terminal statuses across "+fulfil.length+" status groups.",
   ["Fulfilment:",...counts(fulfil,"status"),"Payment:",...counts(payments,"payment_status")].join("\n"),
   "Dispatch exception summary only. No carrier booking, label, tracking update or customer notification occurred.",
   ["Reconcile confirmed orders with dispatch evidence before booking carriers.","Do not dispatch based only on aggregate status."],fulfil.length?[]:["No fulfilment status rows returned."]);
 }
 case "returns-manager":{
  const returns=rows(d,"return_reason_aggregates"),unresolved=returns.filter(x=>!["resolved","rejected","closed","refunded"].includes(s(x,"status"))).reduce((a,x)=>a+n(x.request_count),0);
  return out("Returns snapshot: "+unresolved+" unresolved requests across "+returns.length+" status/reason groups.",
   returns.map(x=>"- "+s(x,"status")+" / "+s(x,"reason")+": "+n(x.request_count)).join("\n")||"No return aggregates.",
   "Returns review queue summary only. No return decision, refund or restock was performed.",
   ["Review each request against policy and physical receipt evidence.","Keep refunds and restocking as separately owner-authorised operations."],returns.length?[]:["No return aggregates returned."]);
 }
 case "supplier-manager":{
  const suppliers=rows(d,"supplier_directory"),active=suppliers.filter(x=>x.is_active===true);
  return out("Supplier directory sample: "+suppliers.length+" records; "+active.length+" active; "+(suppliers.length-active.length)+" inactive.",
   suppliers.map(x=>"- "+s(x,"name")+": "+s(x,"category")+": "+(x.is_active===true?"active":"inactive")).join("\n")||"No supplier rows.",
   "Supplier directory review only. No supplier was contacted and no purchase order was created.",
   ["Verify credentials, current pricing, lead time and food-safety documentation before procurement.","Require owner approval before purchase commitments."],suppliers.length?[]:["No supplier records returned."]);
 }
 case "finance-analyst":{
  const months=rows(d,"monthly_order_totals"),refunds=rows(d,"refund_totals"),expenses=rows(d,"expense_totals");
  const gross=months.reduce((a,x)=>a+n(x.order_total_inr),0),refund=refunds.reduce((a,x)=>a+n(x.refunded_inr),0),expense=expenses.reduce((a,x)=>a+n(x.expense_inr),0);
  return out("Finance snapshot: "+inr(gross)+" gross order value; "+inr(refund)+" recorded refunds; "+inr(expense)+" recorded expenses.",
   ["Monthly orders:",...months.map(x=>"- "+s(x,"month")+": "+inr(n(x.order_total_inr))+" / "+n(x.order_count)+" orders"),"Refunds: "+inr(refund),"Expenses: "+inr(expense),"Order value less refunds and expenses: "+inr(gross-refund-expense)+" (not accounting profit; COGS, taxes and settlements may be missing)."].join("\n"),
   "Management summary only. No accounting entries, payment, refund or bank data was changed.",
   ["Reconcile gateway settlements, COD, taxes, COGS and refunds before treating this as profit.","Have an accountant review statutory reporting."],months.length?[]:["No monthly order totals returned."]);
 }
 case "quality-compliance":{
  const batches=rows(d,"batch_records"),unapproved=batches.filter(x=>x.is_approved!==true),lab=batches.filter(x=>!s(x,"lab_report_url").trim()),expiry=batches.filter(x=>date(x.best_before_date)>0&&date(x.best_before_date)<now);
  return out("Batch review: "+batches.length+" records; "+unapproved.length+" unapproved; "+lab.length+" missing lab-report links; "+expiry.length+" past best-before date.",
   batches.map(x=>"- "+s(x,"batch_code")+" / "+s(x,"product_slug")+": approved="+String(x.is_approved)+", lab report="+(s(x,"lab_report_url")?"recorded":"missing")+", best-before="+(s(x,"best_before_date")||"missing")).join("\n")||"No batch rows.",
   "Batch documentation checklist only. No batch was approved, released or altered.",
   ["Investigate expired or unapproved batches under the documented quality procedure.","Verify laboratory reports and regulatory requirements with the responsible compliance professional."],batches.length?[]:["No batch records returned."]);
 }
 case "website-operations":{
  const content=rows(d,"published_content_health"),catalogue=rows(d,"catalogue_health")[0]||{},stale=content.filter(x=>age(x.updated_at,now)>=90);
  return out("Website health: "+content.length+" content records; "+stale.length+" unchanged for at least 90 days; "+n(catalogue.active_products)+"/"+n(catalogue.total_products)+" products active.",
   stale.map(x=>"- "+s(x,"content_key")+": "+s(x,"title")+" ("+age(x.updated_at,now)+" days)").join("\n")||"No content older than 90 days.",
   "Website content/catalogue audit only. No source file, deployment, DNS or production content was changed.",
   ["Review stale pages for factual accuracy and broken links.","Run tests and obtain owner approval before production release."],content.length?[]:["No site-content records returned."]);
 }
 default:return out("No deterministic workflow registered for "+input.agentKey+".","No matching specialist rule.","No work performed.",["Register a tested workflow or request separately approved AI assistance."],["Agent domain rule missing."]);
 }
}

/** AI is reserved for original language generation or ambiguous free-text interpretation. */
export function taskRequiresAi(title:string,instruction:string):boolean{
 const normalized=(title+" "+instruction).toLowerCase();
 const actionable=normalized.replace(/\b(?:do not|don't|never|avoid|without)\s+(?:write|rewrite|compose|brainstorm|translate|create|generate|draft|prepare|produce|make|plan|design|build|develop)\b/g,"");
 const patterns=[
  /\b(?:write|rewrite|compose|brainstorm|translate)\b(?=.{0,140}\b(?:copy|caption|post|social|campaign|email|message|reply|response|article|blog|script|description|creative|content|report|plan|calendar|text|story|slogan|tagline|headline|faq|newsletter|reel|voiceover|press release|brand voice|product narrative|packaging copy)\b)/,
  /\b(?:create|generate|draft|prepare|produce|make|plan|design|build|develop)\b(?=.{0,120}\b(?:copy|caption|post|social|campaign|email|message|reply|response|article|blog|script|description|creative|calendar|story|slogan|tagline|headline|faq|newsletter|reel|voiceover|press release|brand voice|brand identity|product narrative|packaging copy|strategy|logo concept)\b)/,
  /\b(?:social media post|instagram caption|facebook post|ad copy|marketing copy|customer-facing reply|campaign strategy|content calendar|brand identity|product story|press release|logo concept)\b/,
  /\b(?:summari[sz]e|interpret)\b(?=.{0,80}\b(?:this|message|free.?text|complaint|question|customer request)\b)/
 ];
 return patterns.some(pattern=>pattern.test(actionable));
}
