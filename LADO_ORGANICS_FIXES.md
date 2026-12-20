# Lado Organics Website Fix Guide

## CRITICAL ISSUES (P0)

### 1. Missing /about Page
**Problem**: `/about` returns 404
**Solution**: Create `/about` page that redirects to `/our-story` or builds proper About page

**Option A (Simple Redirect)** - Add to `next.config.js`:
```javascript
module.exports = {
  async rewrites() {
    return [
      {
        source: '/about',
        destination: '/our-story',
      },
    ]
  },
}
```

**Option B (Proper Page)** - Create `app/about/page.tsx`:
```tsx
import Image from 'next/image'

export default function AboutPage() {
  return (
    <main>
      <h1>About Lado Organics</h1>
      <p>Traditional farm-to-table dairy rooted in Pilani, Rajasthan</p>
      <p>We craft hand-churned A2 Bilona Ghee from indigenous Tharparkar cow curd</p>
      <p>Visit our Pilani Gaushala to see traditional farming practices</p>
    </main>
  )
}
```

---

### 2. Empty Product Pages
**Problem**: All `/store/*` pages show only title + price - no descriptions, images, or add-to-cart
**Solution**: Create product card component and populate store page

**Create ProductCard Component** (`components/ProductCard.tsx`):
```tsx
import Image from 'next/image'
import Link from 'next/link'

interface ProductCardProps {
  id: string
  name: string
  price: number | string
  description: string
  image: string
  slug: string
}

export function ProductCard({ id, name, price, description, image, slug }: ProductCardProps) {
  return (
    <Link href={`/store/${slug}`}>
      <article className="border rounded-lg p-6 hover:shadow-lg transition-shadow">
        <Image
          src={image}
          alt={name}
          width={400}
          height={400}
          className="object-cover rounded-t-lg h-48 mb-4"
        />
        <h3 className="text-xl font-semibold mb-2">{name}</h3>
        <p className="text-gray-600 text-sm mb-4 line-clamp-3">{description}</p>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-green-600">{price}</span>
          {/* Add-to-cart button would go here */}
        </div>
      </article>
    </Link>
  )
}
```

**Update Store Page** (`app/store/page.tsx`):
```tsx
import { ProductCard } from '@/components/ProductCard'

const products = [
  {
    id: 'a2-bilona-ghee',
    name: 'A2 Bilona Ghee',
    price: '₹5,000',
    description: 'Wood-churned Bilona method from indigenous Tharparkar A2 curd. 1 Liter glass jar.',
    image: '/images/products/a2-bilona-ghee.jpg',
    slug: 'a2-bilona-ghee',
  },
  {
    id: 'tharparkar-dhoop',
    name: 'Tharparkar Dhoop',
    price: '₹1,000',
    description: 'Sacred aromatics crafted from desi cow dung and natural botanicals. Box contains 20 sticks.',
    image: '/images/products/tharparkar-dhoop.jpg',
    slug: 'tharparkar-dhoop',
  },
  // Add remaining products
]

export default function StorePage() {
  return (
    <main>
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {products.map((p) => (
          <ProductCard key={p.id} {...p} />
        ))}
      </section>
    </main>
  )
}
```

---

### 3. Broken Connect Card Asset
**Problem**: `/connect-card.png` returns unsupported content type
**Solution**: Add proper .vcf file and update link

1. Create `public/connect-card.vcf`:
```
BEGIN:VCARD
VERSION:3.0
FN:Lado Organics
ORG:Lado Organics
URL:https://ladoorganics.in
TEL:919636100337
EMAIL:contact@ladoorganics.in
END:VCARD
```

2. Update footer link in layout.tsx:
```tsx
<a href="/images/connect-card.png" download className="text-blue-600 underline">
  Download Connect Card
</a>
<!-- OR for .vcf -->
<a href="/connect-card.vcf" download className="text-blue-600 underline">
  Download Contact Card (.vcf)
</a>
```

---

## HIGH PRIORITY (P1)

### 4. Empty /knowledge Page
**Problem**: Page shows "Harvesting fresh farm details…" but no content
**Solution**: Add knowledge categories

**File**: `app/knowledge/page.tsx`
```tsx
export default function KnowledgePage() {
  return (
    <main>
      <section className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div>
          <h2>A2 Bilona Guides</h2>
          <ul>
            <li><a href="/knowledge/bilona-method">How We Make A2 Ghee</a></li>
            <li><a href="/knowledge/clarified-butter">Ghee Storage Guide</a></li>
          </ul>
        </div>
        <div>
          <h2>Vermicompost & Soil</h2>
          <ul>
            <li><a href="/knowledge/kechua-ratios">Kechua Khad Application Ratios</a></li>
            <li><a href="/knowledge/soil-health">Soil Health Indicators</a></li>
          </ul>
        </div>
      </section>
    </main>
  )
}
```

---

### 5. Empty /community Page
**Problem**: Empty page with SEO conflict
**Solution**: Add minimal content + update robots.txt

**Option A - Add Content** (`app/community/page.tsx`):
```tsx
export default function CommunityPage() {
  return (
    <main>
      <h1>Community</h1>
      <p>We're building a community of conscious consumers in Pilani and beyond.</p>
      <p>Join our <a href="/essentials-club">Essentials Club</a> for repeat deliveries.</p>
      <p>Follow us on <a href="https://wa.me/919636100337">WhatsApp</a> for farm updates.</p>
    </main>
  )
}
```

**Option B - Update robots.txt** (remove community from allow list):
```diff
- Allow: /knowledge
- Allow: /community
+ Disallow: /knowledge
+ Disallow: /community
```

---

### 6. Empty /library Page
**Solution**: Add simple content

**File**: `app/library/page.tsx`
```tsx
export default function LibraryPage() {
  return (
    <main>
      <h1>Library</h1>
      <p>Resources and downloadable materials for our community.</p>
      <ul>
        <li><a href="/knowledge">Knowledge Hub</a></li>
        <li><a href="/connect-card.vcf">Connect Card (.vcf)</a></li>
        <li><a href="/policies/terms">Terms & Conditions</a></li>
        <li><a href="/policies/privacy">Privacy Policy</a></li>
      </ul>
    </main>
  )
}
```

Then update robots.txt to `Disallow: /library`

---

## MEDIUM PRIORITY (P2)

### 7. /search Page - No Search Input
**Solution**: Add search form

**File**: `app/search/page.tsx`
```tsx
export default function SearchPage() {
  return (
    <main>
      <section className="max-w-2xl mx-auto py-12">
        <form 
          onSubmit={(e) => {
            e.preventDefault()
            const formData = new FormData(e.target)
            const query = formData.get('q')?.trim()
            if (query) {
              window.location.href = `/search-results?q=${encodeURIComponent(query)}`
            }
          }}
        >
          <div className="relative">
            <input
              type="search"
              id="search-input"
              name="q"
              placeholder="Search products, farm info, guides..."
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
            <button type="submit" className="absolute right-3 top-1/2 -translate-y-1/2 py-1">
              <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </button>
          </div>
        </form>
      </section>
    </main>
  )
}
```

---

### 8. Product Structured Data
**Solution**: Add JSON-LD to product cards

**Update ProductCard component**:
```tsx
// Inside the article element, after price div:
<script
  type="application/ld+json"
>
{
  "@context": "https://schema.org",
  "@type": "Product",
  "name": "{name}",
  "image": "{image}",
  "description": "{description}",
  "offers": {
    "@type": "Offer",
    "price": "{price}",
    "priceCurrency": "INR",
    "availability": "https://schema.org/InStock"
  }
}
</script>
```

---

## HIGH PRIORITY (P0) - QUICK FIXES

### 9. Fix robots.txt SEO Conflict
**Update robots.txt** to disallow empty sections:
```text
User-Agent: *
Allow: /
Allow: /store
Allow: /store/
Disallow: /admin
Disallow: /admin/
Disallow: /api
Disallow: /api/
Disallow: /auth
Disallow: /auth/
Disallow: /community
Disallow: /community/
Disallow: /dashboard
Disallow: /dashboard/
Disallow: /checkout
Disallow: /login
Disallow: /search
Disallow: /knowledge
Disallow: /library
```

### 10. Add lang Attribute
**Update `<html>` tag** in `layout.tsx`:
```tsx
<html lang="en">  <!-- or lang={params.locale || 'en'} -->
```

### 11. Add Skip Link
**Add to layout.tsx**:
```tsx
<a href="#main-content" className="sr-only focus:focusable focus:outline-none focus:ring-2 focus:ring-blue-500">
  Skip to main content
</a>
```

### 12. Fix Image Asset
**Create proper asset**:
- `/images/connect-card.png` (PNG)
- `/connect-card.vcf` (text file)

---

## IMPLEMENTATION ROADMAP

| Priority | Task | Estimated Time |
|----------|------|----------------|
| P0 | Create /about page | 1 hour |
| P0 | Populate product cards | 2-3 hours |
| P0 | Fix connect-card asset | 30 minutes |
| P1 | Populate /knowledge | 2 hours |
| P1 | Fix /community + robots.txt | 30 minutes |
| P1 | Populate /library | 30 minutes |
| P2 | Add search form | 2 hours |
| P2 | Add JSON-LD schema | 1-2 hours |
| P2 | Fix 3D tour initialization | Unknown |

---

## TECH STACK NOTES

- **Framework**: Next.js (App Router, `/app/*` paths)
- **Styling**: Tailwind CSS
- **Images**: `<NextImage />` component used
- **Likely `next.config.js`** exists with image domains/optimization
- **Files to create/modify**:
  - `components/ProductCard.tsx` (new file)
  - `app/about/page.tsx` (or redirect in next.config.js)
  - `app/store/page.tsx` (update content)
  - `robots.txt` (update at root)
  - `layout.tsx` (add lang, skip link, footer links)

---

## ✅ QUICK-START CHECKLIST

- [ ] Run `next dev` and verify `/about` 404
- [ ] Create `components/ProductCard.tsx` with 3 products as test
- [ ] Add 3 product cards to `/store` page
- [ ] Add `/connect-card.vcf` and update footer link
- [ ] Add minimal content to `/knowledge` and `/community`
- [ ] Update `robots.txt` to disallow empty sections
- [ ] Add search form to `/search` page
- [ ] Add `lang="en"` to `<html>` tag
- [ ] Run `npm run lint` and fix any new errors
- [ ] Deploy and verify all links work

---

**Total estimated time**: 6-8 hours for P0+P1 fixes.

Would you like me to generate any specific file contents in full, or help you set up the Next.js structure?