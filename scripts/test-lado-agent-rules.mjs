import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { evaluateLadoAgentTask, taskRequiresAi } from "../src/lib/lado-agent-rules.ts";

const schedulerSource = await readFile(new URL("../src/app/api/internal/agents/schedule/route.ts",import.meta.url),"utf8");
const scheduledTasks=[...schedulerSource.matchAll(/"([a-z-]+)":\{title:"([^"]+)",instruction:"([^"]+)"\}/g)];
assert.equal(scheduledTasks.length,24);
for (const [,agentKey,title,instruction] of scheduledTasks) assert.equal(taskRequiresAi(title,instruction),false,agentKey+" daily schedule must remain zero-token");
const context = {
  agent_status:[{agent_key:"central-manager",enabled:true,runtime_ready:true},{agent_key:"order-manager",enabled:false,runtime_ready:true}],
  task_status:[{status:"queued",count:2},{status:"failed",count:1}],
  order_status:[{status:"pending_confirmation",count:3}],
  recent_orders:[{order_number:"LO-TEST-001",status:"pending_confirmation",payment_method:"COD",total_inr:1000,created_at:"2026-12-18T00:00:00Z"}],
  inventory:[{slug:"ghee",name_en:"A2 Ghee",label:"500g",sku:"GHEE-500",stock_qty:2,price_inr:1200}],
  published_knowledge:[{category:"shipping",title:"Shipping policy",question_patterns:"shipping | delivery policy",answer:"Approved shipping policy."}],
  published_products:[{name_en:"A2 Ghee",production_method:"Bilona"}],
  contact_consent_aggregates:[{whatsapp_opt_in:true,customer_count:5},{whatsapp_opt_in:false,customer_count:2}],
  waitlist_status_aggregates:[{status:"active",entry_count:4}],
  weekly_order_aggregates:[{week:"2026-12-14",order_count:4,order_total_inr:4000}],
  popular_order_items:[{item_title:"A2 Ghee",quantity_ordered:5}],
  published_site_content:[{content_key:"about",title:"About"}],
  public_catalogue:[{slug:"ghee",description_en:"A short description"}],
  published_content_titles:[{content_key:"about",title:"About"}],
  b2b_enquiry_aggregates:[{status:"open",enquiry_count:2,requested_quantity:20}],
  corporate_enquiry_aggregates:[{status:"open",enquiry_count:1}],
  catalogue:[{slug:"ghee",sku:"GHEE-500",description_en:"",production_method:"Bilona",storage_instructions:"Cool and dry",stock_qty:2,price_inr:1200}],
  fulfilment_status:[{status:"processing",order_count:2}],
  payment_status:[{payment_status:"paid",order_count:2}],
  return_reason_aggregates:[{status:"requested",reason:"damaged",request_count:1}],
  supplier_directory:[{name:"Supplier A",category:"Packaging",is_active:true}],
  monthly_order_totals:[{month:"2026-12-01",order_count:4,order_total_inr:4000}],
  refund_totals:[{refund_method:"gateway",refunded_inr:100,refund_count:1}],
  expense_totals:[{category:"Packaging",expense_inr:200,expense_count:1}],
  batch_records:[{batch_code:"B-1",product_slug:"ghee",is_approved:false,lab_report_url:null,best_before_date:"2026-01-01"}],
  published_content_health:[{content_key:"about",title:"About",updated_at:"2026-01-01"}],
  catalogue_health:[{active_products:4,total_products:5}]
};
const keys = [
  "central-manager","order-manager","inventory-manager","customer-support","customer-follow-up",
  "marketing-manager","social-media-manager","seo-manager","sales-manager","product-manager",
  "shipping-manager","returns-manager","supplier-manager","finance-analyst","quality-compliance","website-operations",
  "herd-erp-manager","blog-editorial-manager","community-moderator","stays-hospitality-manager",
  "gau-seva-steward","loyalty-growth-manager","knowledge-librarian","security-audit-monitor"
];
for (const agentKey of keys) {
  const evaluated = evaluateLadoAgentTask({agentKey,agentName:agentKey,title:"Run deterministic review",instruction:"Check current operational exceptions",context});
  assert.ok(evaluated.summary.length > 10, agentKey+" summary missing");
  assert.ok(evaluated.analysis.length > 0, agentKey+" analysis missing");
  assert.ok(evaluated.draft.length > 0, agentKey+" draft missing");
  if (agentKey !== "central-manager") assert.equal(evaluated.proposed_subtasks.length,0,agentKey+" must not create unapproved child tasks");
}
assert.match(evaluateLadoAgentTask({agentKey:"order-manager",agentName:"Order Manager",title:"Review pending orders",instruction:"Check pending confirmations",context},Date.parse("2026-12-22T00:00:00Z")).summary,/pending confirmation/);
assert.match(evaluateLadoAgentTask({agentKey:"inventory-manager",agentName:"Inventory Manager",title:"Review stock",instruction:"Find low stock",context}).summary,/low stock/);
assert.ok(evaluateLadoAgentTask({agentKey:"central-manager",agentName:"Central",title:"Orchestrate",instruction:"Review business health",context}).proposed_subtasks.some(x=>x.agent_key==="order-manager"));
assert.match(evaluateLadoAgentTask({agentKey:"customer-support",agentName:"Customer Support",title:"Find answer",instruction:"shipping",context}).draft,/Approved shipping policy/);
assert.match(evaluateLadoAgentTask({agentKey:"customer-support",agentName:"Customer Support",title:"Daily published support knowledge audit",instruction:"Check coverage",context}).summary,/^Support audit:/);
assert.match(evaluateLadoAgentTask({agentKey:"shipping-manager",agentName:"Shipping Manager",title:"Daily check",instruction:"Check orders",context:{fulfilment_status:[{status:"pending_confirmation",order_count:3}],payment_status:[{payment_status:"pay_on_delivery",order_count:4}]}}).analysis,/- pending_confirmation: 3/);
assert.match(evaluateLadoAgentTask({agentKey:"sales-manager",agentName:"Sales Manager",title:"Daily check",instruction:"Check pipeline",context:{b2b_enquiry_aggregates:[],corporate_enquiry_aggregates:[{status:"open",enquiry_count:4}]}}).analysis,/- open: 4/);
assert.match(evaluateLadoAgentTask({agentKey:"central-manager",agentName:"Central",title:"blog each day",instruction:"Write blog each day",context}).summary,/\/admin\/ultimate-ai/);
assert.equal(taskRequiresAi("Review inventory","Check current stock quantities"),false);
assert.equal(taskRequiresAi("Draft an order review","List pending order exceptions"),false);
assert.equal(taskRequiresAi("Create Instagram caption","Write a caption for a product"),true);
assert.equal(taskRequiresAi("Create weekly social media calendar","Prepare next week's content calendar"),true);
assert.equal(taskRequiresAi("Draft customer reply","Respond to this customer"),true);
assert.equal(taskRequiresAi("Prepare a product caption","Use approved facts only"),true);
assert.equal(taskRequiresAi("Audit social schedule","Do not write posts; only report scheduled dates"),false);
assert.equal(taskRequiresAi("Summarise this customer complaint","Interpret the supplied free text"),true);
assert.equal(taskRequiresAi("Plan a marketing campaign","Build the campaign strategy"),true);
assert.equal(taskRequiresAi("Create a product story","Use approved product facts"),true);
assert.equal(taskRequiresAi("Draft a FAQ","Answer common customer questions"),true);
assert.equal(taskRequiresAi("Audit campaign performance","Do not design new content; report the metrics"),false);
console.log("Passed: 24 deterministic specialist workflows, evidence-only output and AI intent classification.");
