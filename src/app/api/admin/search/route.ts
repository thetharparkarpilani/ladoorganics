import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {getAdminActor} from "@/lib/admin-auth";
import {enforceRateLimit} from "@/lib/rate-limit";
export const runtime="nodejs";export const dynamic="force-dynamic";
type SearchResult={id:string;type:"order"|"customer"|"product";title:string;subtitle:string;href:string;};
const clean=(value:string|null,max:number)=>String(value||"").trim().replace(/[\u0000-\u001f]/g,"").slice(0,max);
export async function GET(req:NextRequest){
 const limited=await enforceRateLimit(req,"admin_search_read",60,300);
 if(limited)return limited;
 const actor=await getAdminActor(req,"operations");
 if(!actor)return NextResponse.json({error:"Admin search access required."},{status:401,headers:{"Cache-Control":"private,no-store"}});
 const query=clean(req.nextUrl.searchParams.get("q"),80);
 if(query.length<2)return NextResponse.json({results:[],query},{headers:{"Cache-Control":"private,no-store"}});
 try{
  const [orders,customers,products]=await Promise.all([
   db.query("SELECT id::text,order_number,guest_name,guest_email,status,total_inr FROM orders WHERE position(lower($1) in lower(COALESCE(order_number,'')))>0 OR position(lower($1) in lower(COALESCE(guest_name,'')))>0 OR position(lower($1) in lower(COALESCE(guest_email,'')))>0 ORDER BY created_at DESC LIMIT 5",[query]),
   db.query("SELECT id::text,full_name,email FROM users WHERE role='customer' AND (position(lower($1) in lower(COALESCE(full_name,'')))>0 OR position(lower($1) in lower(COALESCE(email,'')))>0) ORDER BY created_at DESC LIMIT 5",[query]),
   db.query("SELECT p.id::text,p.name_en,p.slug,v.sku,v.price_inr,v.stock_qty FROM products p LEFT JOIN product_variants v ON v.product_id=p.id WHERE position(lower($1) in lower(COALESCE(p.name_en,'')))>0 OR position(lower($1) in lower(COALESCE(p.slug,'')))>0 OR position(lower($1) in lower(COALESCE(v.sku,'')))>0 ORDER BY p.created_at DESC LIMIT 5",[query])
  ]);
  const results:SearchResult[]=[
   ...orders.rows.map(row=>({id:String(row.id),type:"order" as const,title:String(row.order_number),subtitle:[row.guest_name,row.status,"₹"+Number(row.total_inr||0).toLocaleString("en-IN")].filter(Boolean).join(" · "),href:"/admin/orders?search="+encodeURIComponent(String(row.order_number))})),
   ...customers.rows.map(row=>({id:String(row.id),type:"customer" as const,title:String(row.full_name||"Customer"),subtitle:String(row.email||"Customer profile"),href:"/admin/customers?search="+encodeURIComponent(String(row.email||row.full_name||""))})),
   ...products.rows.map(row=>({id:String(row.id)+":"+String(row.sku||""),type:"product" as const,title:String(row.name_en||row.slug),subtitle:[row.sku,"₹"+Number(row.price_inr||0).toLocaleString("en-IN"),"Stock "+Number(row.stock_qty||0)].filter(Boolean).join(" · "),href:"/admin/inventory?search="+encodeURIComponent(String(row.sku||row.slug||""))}))
  ];
  return NextResponse.json({query,results:results.slice(0,12),counts:{orders:orders.rows.length,customers:customers.rows.length,products:products.rows.length}},{headers:{"Cache-Control":"private,no-store,max-age=0"}});
 }catch(error){
  console.error("Admin global search failed:",error);
  return NextResponse.json({error:"Business search is temporarily unavailable."},{status:503,headers:{"Cache-Control":"private,no-store"}});
 }
}
