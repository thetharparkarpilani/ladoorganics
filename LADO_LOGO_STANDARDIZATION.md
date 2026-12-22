# Lado Organics — Logo Standardization Guide

## Source Image
```
https://github.com/thetharparkarpilani/ladoorganics/blob/main/public/images/lado-organics/Ladologo.png
```

**Goal**: One logo file used everywhere — favicon, app icon, website header, footer, connect card, PWA icons.

---

## Step 1: Save All Logo Variants (Do Once)

Save these files from your GitHub repo into your `public/` folder:

| File | Source URL | Where It's Used |
|------|-----------|-----------------|
| `public/images/lado-organics/Ladologo.png` | Already in repo | Header logo, main logo |
| `public/favicon.ico` | Convert from Ladologo.png | Browser tab icon |
| `public/favicon-16x16.png` | Convert from Ladologo.png | Browser tab (small) |
| `public/favicon-32x32.png` | Convert from Ladologo.png | Browser tab (large) |
| `public/apple-touch-icon.png` | Convert from Ladologo.png | iOS app icon when bookmarked |
| `public/android-chrome-192x192.png` | Convert from Ladologo.png | Android PWA icon |
| `public/android-chrome-512x512.png` | Convert from Ladologo.png | Android PWA icon (large) |
| `public/site.webmanifest` | Create new file | PWA manifest |
| `public/connect-card.png` | Same as Ladologo.png | Connect card image |
| `public/connect-card.vcf` | Text file | Contact card download |

**How to convert PNG to ICO**: Use any online converter (cloudconvert.com, convertico.com) or upload the PNG and download the ICO variants.

---

## Step 2: Add `<head>` Tags (Next.js App Router)

**File**: `app/layout.tsx` (or your root layout)

Replace your existing `<head>` section with this:

```tsx
import Image from 'next/image'

export const metadata = {
  title: 'Lado Organics | Lado Love Pure',
  description: 'Traditional farm-to-table dairy rooted in Pilani, Rajasthan',
  openGraph: {
    images: ['/images/lado-organics/Ladologo.png'],
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        
        {/* Favicons */}
        <link rel="icon" type="image/x-icon" href="/favicon.ico" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/site.webmanifest" />
        <link rel="mask-icon" href="/images/lado-organics/Ladologo.png" color="#22c55e" />
        
        {/* Theme color */}
        <meta name="theme-color" content="#ffffff" />
        <meta name="apple-mobile-web-app-title" content="Lado Organics" />
        <meta name="application-name" content="Lado Organics" />
        
        {/* PWA */}
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        
      </head>
      <body>
        {children}
      </body>
    </html>
  )
}
```

---

## Step 3: Create PWA Manifest

**File**: `public/site.webmanifest`

```json
{
  "name": "Lado Organics",
  "short_name": "Lado Organics",
  "description": "Traditional farm-to-table dairy rooted in Pilani, Rajasthan",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#ffffff",
  "icons": [
    {
      "src": "/android-chrome-192x192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "/android-chrome-512x512.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ]
}
```

---

## Step 4: Standardize Header Logo

**File**: `components/Header.tsx` or wherever your navigation lives

```tsx
import Link from 'next/link'
import Image from 'next/image'

export function Header() {
  return (
    <header className="flex items-center justify-between p-4">
      {/* Logo Link */}
      <Link href="/">
        <Image
          src="/images/lado-organics/Ladologo.png"
          alt="Lado Organics"
          width={200}
          height={60}
          className="h-12 w-auto object-contain"
          priority
        />
      </Link>
      
      {/* Navigation */}
      <nav>
        {/* ... your nav links ... */}
      </nav>
    </header>
  )
}
```

---

## Step 5: Standardize Footer Logo

**File**: `components/Footer.tsx`

```tsx
import Image from 'next/image'

export function Footer() {
  return (
    <footer className="bg-gray-50 p-6 border-t">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
        
        {/* Footer Logo */}
        <div className="flex-shrink-0">
          <Image
            src="/images/lado-organics/Ladologo.png"
            alt="Lado Organics"
            width={160}
            height={48}
            className="h-10 w-auto object-contain"
          />
        </div>
        
        {/* Connect Card / Social Links */}
        <div className="flex gap-4">
          <a href="/connect-card.png" download className="text-blue-600 underline">
            Download Connect Card
          </a>
          <a href="https://wa.me/919636100337" target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>
        </div>
        
      </div>
    </footer>
  )
}
```

---

## Step 6: Fix Connect Card Image

**File**: `components/ConnectCard.tsx` or wherever you render it

Replace any different image URL with:

```tsx
<Image
  src="/images/lado-organics/Ladologo.png"
  alt="Lado Organics Connect Card"
  width={400}
  height={400}
/>
```

**And create** `public/connect-card.png` — copy `Ladologo.png` to this path (same file).

---

## Step 7: Update All Logo Instances Across Your Codebase

Search your codebase for these patterns and replace them:

| Search For | Replace With |
|-----------|--------------|
| Any logo URL other than `/images/lado-organics/Ladologo.png` | `/images/lado-organics/Ladologo.png` |
| Any `<img src="...logo...">` | `<Image src="/images/lado-organics/Ladologo.png" ... />` |
| Any hardcoded icon path | `/favicon.ico`, `/favicon-16x16.png`, etc. |

**Run this grep in your repo**:
```bash
grep -r "logo" --include="*.tsx" --include="*.ts" --include="*.html" --include="*.jsx" .
```

Replace every match with the standardized path.

---

## Step 8: Update `robots.txt` (Optional but Recommended)

**File**: `public/robots.txt`

Ensure your favicons are crawlable:
```text
Allow: /favicon.ico
Allow: /favicon-16x16.png
Allow: /favicon-32x32.png
Allow: /apple-touch-icon.png
Allow: /android-chrome-192x192.png
Allow: /android-chrome-512x512.png
Allow: /site.webmanifest
```

---

## Quick Checklist

- [ ] Download `Ladologo.png` from your GitHub repo
- [ ] Save it to `public/images/lado-organics/Ladologo.png`
- [ ] Create favicon variants (ICO, PNG 16x16, 32x32)
- [ ] Create `apple-touch-icon.png` (180x180)
- [ ] Create `android-chrome-192x192.png` and `android-chrome-512x512.png`
- [ ] Create `public/site.webmanifest`
- [ ] Update `app/layout.tsx` with all `<head>` tags
- [ ] Update header component to use `Ladologo.png`
- [ ] Update footer component to use `Ladologo.png`
- [ ] Update connect card to use `Ladologo.png`
- [ ] Search codebase for all other logo URLs and replace
- [ ] Run `npm run dev` and verify logo appears on every page
- [ ] Open site on mobile phone to verify app icon/bookmark icon
- [ ] Deploy to production

---

## Files You Need to Create/Edit

| File | Action |
|------|--------|
| `public/favicon.ico` | Create (convert from PNG) |
| `public/favicon-16x16.png` | Create |
| `public/favicon-32x32.png` | Create |
| `public/apple-touch-icon.png` | Create |
| `public/android-chrome-192x192.png` | Create |
| `public/android-chrome-512x512.png` | Create |
| `public/site.webmanifest` | Create |
| `public/connect-card.png` | Copy from Ladologo.png |
| `app/layout.tsx` | Edit — add favicon/manifest tags |
| `components/Header.tsx` | Edit — standardize logo |
| `components/Footer.tsx` | Edit — standardize logo |

---

**Estimated time**: 1–2 hours for a developer, or you can give this entire file to Gemini and ask it to implement each step.

---

**No GitHub access needed from me** — you implement these changes in your own repo and push them yourself.