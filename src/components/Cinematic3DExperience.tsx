"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useCart } from "@/context/CartContext";
import { useLocale } from "@/context/LocaleContext";
import type { ProductDTO } from "@/types/domain";
import CartCheckoutDrawer from "@/components/CartCheckoutDrawer";
import styles from "./Cinematic3DExperience.module.css";
import { mountLadoWorld } from "./LadoWorldEngine";

type ProductKind = "ghee" | "milk" | "dhoop" | "soil" | "kesar" | "generic";

function productKind(slug: string): ProductKind {
  if (slug.includes("ghee")) return "ghee";
  if (slug.includes("milk")) return "milk";
  if (slug.includes("dhoop")) return "dhoop";
  if (slug.includes("khad") || slug.includes("compost")) return "soil";
  if (slug.includes("kesar")) return "kesar";
  return "generic";
}

function FarmCanvas({ kind }: { kind: ProductKind }) {
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const [fallback,setFallback]=useState(false);
  const [fallbackMessage,setFallbackMessage]=useState("");

  useEffect(()=>{
    const canvas=canvasRef.current;
    if(!canvas)return;
    let dispose:(()=>void)|undefined;
    let active=true;
    const fail=(error:Error)=>{
      console.error("Lado 3D scene could not continue:",error);
      if(active){setFallbackMessage(error.message);setFallback(true);}
    };
    setFallback(false);
    setFallbackMessage("");
    try{
      dispose=mountLadoWorld(canvas,kind,fail);
    }catch(error){
      fail(error instanceof Error?error:new Error("The browser could not initialize WebGL."));
    }
    return()=>{active=false;dispose?.();};
  },[kind]);

  return <div className={styles.canvasFrame}>
    {!fallback
      ? <canvas ref={canvasRef} className={styles.canvas} aria-label="Interactive three-dimensional Lado farm landscape. Drag to look around, or focus this scene and use the arrow keys. Press Home to reset the view." tabIndex={0} />
      : <div className={styles.sceneFallback} role="img" aria-label="Lado farm landscape visual fallback"><span className={styles.fallbackSun}/><span className={styles.fallbackHills}/><span className={styles.fallbackFarm}/><div className={styles.fallbackMessage}><strong>3D preview unavailable</strong><span>{fallbackMessage||"Your browser or device could not start the 3D scene."}</span><span>Try a current desktop browser with hardware acceleration enabled.</span></div></div>}
    <div className={styles.sceneCaption}><span>28.3670° N · PILANI, RAJASTHAN</span><span>{fallback?"FARM PREVIEW":"DRAG OR USE ARROW KEYS"}</span></div>
  </div>;
}

export default function Cinematic3DExperience() {
  const {locale}=useLocale();
  const {addToCart,itemCount,setDrawerOpen}=useCart();
  const [products,setProducts]=useState<ProductDTO[]>([]);
  const [catalogState,setCatalogState]=useState<"loading"|"ready"|"error">("loading");
  const [selectedSlug,setSelectedSlug]=useState("");
  const [menuOpen,setMenuOpen]=useState(false);
  const selectedProduct=useMemo(()=>products.find(p=>p.slug===selectedSlug)||products[0]||null,[products,selectedSlug]);
  const selectedKind=productKind(selectedProduct?.slug||"");

  useEffect(()=>{
    let active=true;
    fetch("/api/catalog",{cache:"no-store"}).then(r=>r.ok?r.json():Promise.reject(new Error("Catalogue unavailable"))).then(data=>{
      if(!active)return;
      if(Array.isArray(data?.catalog)){setProducts(data.catalog);setSelectedSlug(data.catalog[0]?.slug||"");setCatalogState("ready");}
      else setCatalogState("error");
    }).catch(()=>{if(active)setCatalogState("error");});
    return()=>{active=false;};
  },[]);

  const productName=(product:ProductDTO)=>locale==="hi"?(product.nameHi||product.nameEn):locale==="ma"?(product.nameMa||product.nameEn):product.nameEn;
  const addSelected=()=>{
    if(!selectedProduct)return;
    const variant=selectedProduct.variants.find(v=>v.isDefault)||selectedProduct.variants[0];
    if(!variant||variant.stockQty<1)return;
    addToCart({variantId:variant.id,sku:variant.sku,title:productName(selectedProduct),priceInr:Number(variant.priceInr),quantity:1,maxStock:Math.max(1,variant.stockQty)});
  };

  return <div className={styles.experience}>
    <header className={styles.header}>
      <Link href="/" className={styles.brand} aria-label="Lado Organics classic website"><Image src="/images/lado-organics/Ladologo.png" alt="Lado Organics — Lado Love Pure" width={150} height={84} priority /></Link>
      <button type="button" className={styles.menuButton} onClick={()=>setMenuOpen(v=>!v)} aria-expanded={menuOpen} aria-controls="lado-3d-navigation">{menuOpen?"Close":"Explore"}</button>
      <nav id="lado-3d-navigation" className={menuOpen?styles.nav+" "+styles.navOpen:styles.nav} aria-label="3D experience navigation">
        <Link href="#world" onClick={()=>setMenuOpen(false)}>The world</Link><Link href="#collection" onClick={()=>setMenuOpen(false)}>Collection</Link><Link href="/our-story" onClick={()=>setMenuOpen(false)}>Our story</Link><Link href="/trace" onClick={()=>setMenuOpen(false)}>Trace a batch</Link><Link href="/dashboard" onClick={()=>setMenuOpen(false)}>My account</Link><Link href="/contact" onClick={()=>setMenuOpen(false)}>Contact</Link>
      </nav>
      <div className={styles.headerActions}><button type="button" className={styles.bagButton} onClick={()=>setDrawerOpen(true)}>Bag <span>{itemCount}</span></button><Link href="/" className={styles.modeSwitch}>Classic site <span>↗</span></Link></div>
    </header>

    <main>
      <section id="world" className={styles.hero}>
        <FarmCanvas kind={selectedKind}/>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>A LIVING LANDSCAPE · PILANI, RAJASTHAN</p>
          <h1>Come closer<br/><em>to the source.</em></h1>
          <p className={styles.intro}>Step into the world of Lado Organics. Explore the farm, discover our collection and experience the care behind every choice.</p>
          <div className={styles.heroActions}><a href="#collection" className={styles.primaryButton}>Explore the collection <span>↓</span></a><Link href="/" className={styles.textButton}>Return to classic website ↗</Link></div>
        </div>
        <div className={styles.heroFoot}><span>01 / THE LADO WORLD</span><span>AN INTERACTIVE FARM EXPERIENCE</span></div>
        <div className={styles.verticalNote}>ROOTED IN TRADITION · CLOSE TO NATURE</div>
      </section>

      <section id="collection" className={styles.collection}>
        <div className={styles.sectionIntro}><div><p className={styles.eyebrow}>THE LADO COLLECTION</p><h2>Made with care.<br/><em>Chosen with meaning.</em></h2></div><p>Explore products currently listed in our live catalogue. Product details, available pack sizes and prices are kept in sync with the Lado store.</p></div>
        {catalogState==="loading"?<p className={styles.state}>Loading the live collection…</p>:catalogState==="error"?<p className={styles.state}>The live collection is temporarily unavailable. Please visit the <Link href="/store">classic store</Link> or try again shortly.</p>:products.length===0?<p className={styles.state}>There are no products available to display right now.</p>:<>
          <div className={styles.productRail} role="group" aria-label="Live Lado Organics products">
            {products.map(product=>{
              const active=selectedProduct?.slug===product.slug;
              const variant=product.variants.find(v=>v.isDefault)||product.variants[0];
              return <button key={product.id} type="button" className={active?styles.productCard+" "+styles.productActive:styles.productCard} onClick={()=>setSelectedSlug(product.slug)} aria-pressed={active}>
                <span className={styles.productImage} style={product.imageUrl?{backgroundImage:"url("+JSON.stringify(product.imageUrl)+")"}:undefined}><span className={styles.productOrb}/></span>
                <span className={styles.productInfo}><strong>{productName(product)}</strong><small>{variant?"From ₹"+Number(variant.priceInr).toLocaleString("en-IN"):"Price to be confirmed"}</small></span>
                <span className={styles.productSelect}>{active?"Selected":"View in 3D"} ↗</span>
              </button>;
            })}
          </div>
          {selectedProduct&&<div className={styles.selectedProduct}>
            <div><p className={styles.eyebrow}>CURRENTLY EXPLORING</p><h3>{productName(selectedProduct)}</h3><p>{selectedProduct.descriptionEn}</p></div>
            <div className={styles.selectedActions}><button type="button" className={styles.primaryButton} onClick={addSelected} disabled={!selectedProduct.variants.some(v=>v.stockQty>0)}>Add to bag <span>＋</span></button><Link href={"/store/"+selectedProduct.slug} className={styles.textButton}>Product details ↗</Link></div>
          </div>}
        </>}
      </section>

      <section className={styles.storyBand}>
        <div><p className={styles.eyebrow}>LADO LOVE PURE</p><h2>Tradition lives<br/><em>in every detail.</em></h2></div>
        <p>From the land around Pilani to the products in your home, discover the story behind Lado Organics at your own pace.</p>
        <Link href="/our-story" className={styles.storyLink}>Discover our story <span>↗</span></Link>
      </section>
    </main>

    <footer className={styles.footer}><Link href="/" aria-label="Back to classic Lado Organics website"><Image src="/images/lado-organics/Ladologo.png" alt="Lado Organics" width={130} height={74}/></Link><span>© {new Date().getFullYear()} Lado Organics · Pilani, Rajasthan</span><Link href="/">Switch to classic website ↗</Link></footer>
    <CartCheckoutDrawer/>
  </div>;
}
