---
name: Siora Ethereal Essence
colors:
  surface: '#fbf9f9'
  surface-dim: '#dbdad9'
  surface-bright: '#fbf9f9'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f5f3f3'
  surface-container: '#efeded'
  surface-container-high: '#e9e8e7'
  surface-container-highest: '#e3e2e2'
  on-surface: '#1b1c1c'
  on-surface-variant: '#444748'
  inverse-surface: '#303031'
  inverse-on-surface: '#f2f0f0'
  outline: '#747878'
  outline-variant: '#c4c7c7'
  surface-tint: '#5f5e5e'
  primary: '#000000'
  on-primary: '#ffffff'
  primary-container: '#1c1b1b'
  on-primary-container: '#858383'
  inverse-primary: '#c8c6c5'
  secondary: '#795902'
  on-secondary: '#ffffff'
  secondary-container: '#fdd275'
  on-secondary-container: '#775800'
  tertiary: '#000000'
  on-tertiary: '#ffffff'
  tertiary-container: '#1c1c19'
  on-tertiary-container: '#858480'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e5e2e1'
  primary-fixed-dim: '#c8c6c5'
  on-primary-fixed: '#1c1b1b'
  on-primary-fixed-variant: '#474646'
  secondary-fixed: '#ffdf9e'
  secondary-fixed-dim: '#ebc166'
  on-secondary-fixed: '#261a00'
  on-secondary-fixed-variant: '#5b4300'
  tertiary-fixed: '#e5e2dd'
  tertiary-fixed-dim: '#c8c6c2'
  on-tertiary-fixed: '#1c1c19'
  on-tertiary-fixed-variant: '#474743'
  background: '#fbf9f9'
  on-background: '#1b1c1c'
  surface-variant: '#e3e2e2'
  champagne-gold: '#C9A24B'
  onyx-black: '#111111'
  ivory-cream: '#FAF7F2'
  pure-white: '#FFFFFF'
  muted-gold: '#E2D1A8'
typography:
  display-lg:
    fontFamily: Playfair Display
    fontSize: 64px
    fontWeight: '600'
    lineHeight: 72px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Playfair Display
    fontSize: 40px
    fontWeight: '500'
    lineHeight: 48px
  headline-lg-mobile:
    fontFamily: Playfair Display
    fontSize: 32px
    fontWeight: '500'
    lineHeight: 40px
  headline-md:
    fontFamily: Playfair Display
    fontSize: 28px
    fontWeight: '500'
    lineHeight: 36px
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-lg:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.1em
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.05em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  container-max: 1280px
  gutter: 32px
  margin-desktop: 64px
  margin-mobile: 20px
  section-gap: 120px
  stack-sm: 8px
  stack-md: 16px
  stack-lg: 24px
---

## Brand & Style

The brand personality is sophisticated, ethereal, and uncompromisingly premium. This design system targets a discerning audience that values the olfactory arts as a form of self-expression. The UI evokes a sense of "quiet luxury"—where the product is the hero, and the interface acts as a curated gallery.

The design style is **Minimalism** blended with **Editorial** influences. It utilizes expansive whitespace (luxurious "breathing room"), a restrained but warm color palette, and high-contrast typography to mirror the experience of a high-end physical boutique. Visual elements are sharp and intentional, avoiding unnecessary ornamentation to let the fragrance photography and gold accents command attention.

## Colors

The palette is anchored in a trio of tones that define luxury: **Onyx Black** for authoritative structure and text, **Ivory Cream** for a warm, soft background that feels more premium than pure white, and **Champagne Gold** for moments of elevation.

- **Primary:** Onyx Black is used for core navigation, headings, and primary CTAs to ground the experience.
- **Secondary:** Champagne Gold is reserved for accents, hover states, and critical "Add to Cart" actions to simulate the glint of a perfume bottle's hardware.
- **Background:** Ivory Cream serves as the primary canvas, creating a tactile, paper-like quality. 
- **Surfaces:** Pure White is utilized for cards and interactive containers to create subtle contrast against the ivory background.

## Typography

This design system uses a classic serif/sans-serif pairing to balance tradition with modernity. 

**Playfair Display** is used for all headlines. Its high-contrast strokes reflect the elegance of fashion editorial. Larger display sizes should use tighter letter spacing for a more "locked-in" premium feel.

**Inter** is used for body text and functional labels. It provides exceptional legibility at small sizes, ensuring that ingredient lists and fragrance notes are easy to read. 

For navigation and category labels, use `label-lg` with uppercase styling and increased letter spacing to evoke the branding of luxury perfume houses.

## Layout & Spacing

The layout follows a **Fixed Grid** philosophy on desktop to maintain a curated, boutique-like appearance. 

- **Desktop:** A 12-column grid with a 1280px max-width. Margins are generous (64px) to emphasize the premium nature of the brand.
- **Section Spacing:** Vertical gaps between major content blocks (e.g., Hero to Featured Collection) are intentionally large (120px) to prevent the UI from feeling cluttered.
- **Mobile:** Transition to a 4-column fluid grid with 20px margins. Product cards in lists should switch to a single-column or tight two-column layout to maintain image impact.

All spacing is based on an 8px base unit, ensuring mathematical harmony across all components.

## Elevation & Depth

To maintain a minimalist aesthetic, depth is created through **Tonal Layers** and **Ambient Shadows** rather than heavy gradients.

- **Surface Strategy:** Cards and containers use a Pure White background against the Ivory Cream page background to create a "lifted" effect without needing harsh borders.
- **Shadows:** Use extremely soft, low-opacity shadows (e.g., `box-shadow: 0 4px 20px rgba(17, 17, 17, 0.04)`). The goal is for the shadow to be felt rather than seen, suggesting a gentle float.
- **Interactive Depth:** Upon hover, elements like product cards may increase shadow spread slightly or use a subtle 1px Champagne Gold border to indicate focus.

## Shapes

The shape language is **Soft**. 

While the overall vibe is sharp and editorial, a subtle 4px (0.25rem) radius on buttons and input fields prevents the design from feeling too aggressive or cold. 

- **Buttons:** Use a `soft` (0.25rem) radius for a modern look, or `pill-shaped` for specific promotional CTAs to add variety.
- **Product Imagery:** Should remain sharp (0px radius) to mimic the crisp edges of glass fragrance bottles.
- **Form Inputs:** Utilize the `soft` radius with a 1px Onyx Black border for a clean, structural feel.

## Components

### Buttons
Primary buttons use an Onyx Black fill with Pure White text for maximum authority. Secondary buttons or "Add to Cart" actions use the Champagne Gold fill. All buttons should utilize the `label-lg` typography style (uppercase with spacing).

### Cards
Product cards are minimal. The image is the hero, followed by a `headline-md` serif name and a `body-md` price. Avoid borders; use the tonal difference between Pure White and Ivory Cream to define the card area.

### Input Fields
Inputs are underlined or fully boxed with a thin 1px border in a muted neutral. Focus states should transition the border color to Champagne Gold.

### Chips/Tags
Used for fragrance notes (e.g., "Oud", "Floral"). These should be pill-shaped with an Ivory Cream fill and a 1px Muted Gold border, using `label-sm` text.

### Lists & Navigation
The main navigation should be centered with ample spacing between items. Hover states involve a subtle fade or a thin underline in Champagne Gold.