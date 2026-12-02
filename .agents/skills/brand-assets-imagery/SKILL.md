---
name: brand-assets-imagery
description: Protect and correctly display Lado Organics logos, packaging photographs, farm imagery and brand assets.
---

# Brand Assets and Image Integrity

## Non-negotiable rule
Original user-provided logo and product packaging artwork are source assets. Do not redraw, regenerate, retouch, recolour, crop, stretch, recompress or replace them unless the user explicitly asks for that exact change.

## Workflow
1. Inspect repository asset directories and existing image references before editing.
2. Identify the approved master logo and product image files; use exact paths and case-sensitive filenames.
3. Build an inventory mapping each product record to its original image.
4. Check file type, dimensions, aspect ratio, transparency, file size and duplicate/ambiguous names.
5. Review Next.js Image configuration and any remote host allowlists.
6. Use layout modes that preserve full package artwork (usually contain for pack shots); use cover only for genuine lifestyle photography where cropping is intentional and safe.
7. Ensure the logo is never stretched, clipped, obscured or replaced by a text approximation.
8. Add descriptive alt text without making unsupported product claims.
9. Test all image URLs and actual rendered output at desktop and mobile sizes, including fallback and missing-image behaviour.

## Acceptance criteria
- Every product card/detail shows the correct original asset.
- Logo and label text remain legible and complete.
- No image path case mismatch or 404.
- No accidental use of another product's packaging.
- User-provided source files remain unchanged.
