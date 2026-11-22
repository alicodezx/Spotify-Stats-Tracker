# Applied design specification

Extracted from `DESIGN-spotify.md` and used as the implementation contract for this redesign.

## Visual philosophy

- **Content-first darkness:** the application recedes into near-black surfaces so music data remains the focus.
- **Compact application density:** this is an analytical tool, not an editorial landing page. Content is tightly but consistently spaced on an 8px base rhythm.
- **Singular functional accent:** Spotify green is reserved for active navigation, primary actions, selected states, and chart emphasis—not decorative backgrounds.
- **Achromatic UI:** white and silver text over charcoal surfaces. Any non-green color is semantic (error, warning, information) or data-viz differentiation required for legibility.
- **Tactile geometry:** pill controls, circular icon controls, 6–8px content containers, heavy dark elevation shadows.

## Tokens

### Color

| Role | Value |
|---|---|
| Page / deepest background | `#121212` |
| Surface | `#181818` |
| Interactive surface | `#1f1f1f` |
| Elevated card | `#252525` |
| Alternate elevated card | `#272727` |
| Primary text | `#ffffff` |
| Secondary text | `#b3b3b3` |
| Brighter secondary text | `#cbcbcb` |
| Brand / active | `#1ed760` |
| Brand border | `#1db954` |
| Border | `#4d4d4d` |
| Light border | `#7c7c7c` |
| Error | `#f3727f` |
| Warning | `#ffa42b` |
| Information | `#539df5` |

### Elevation

- Card / menu: `0 8px 8px rgba(0,0,0,.3)`
- Dialog: `0 8px 24px rgba(0,0,0,.5)`
- Recessed input: `0 1px 0 #121212, 0 0 0 1px #7c7c7c inset`

### Typography

- UI and title fallback stack: `SpotifyMixUI`, `SpotifyMixUITitle`, Circular-script fallbacks, `Helvetica Neue`, Helvetica, Arial, and international system fallbacks.
- Weight hierarchy: 700 primary emphasis, 400 body/inactive, 600 sparingly.
- Compact scale: 10, 12, 14, 16, 18, 24px with larger dashboard hero figures used only for primary analytics.
- Buttons: 14px, 700, uppercase, 1.4px tracking.
- Body: 14–16px, regular, compact line height.

### Geometry

- Tags 2px; small controls 4px; cards/art 6px; sections/dialogs 8px.
- Buttons and search controls: 500–9999px pill radius.
- Icon controls: circular.
- Sidebar: fixed desktop, collapsed intermediate, bottom navigation on mobile.

### Spacing and layout

- 8px base rhythm, using 4/8/12/16/20/24/32/40/48px steps.
- Fixed sidebar plus a fluid main region.
- Main content uses one shared maximum width and horizontal gutter at every route.
- Dense grids: five columns large desktop, three desktop/tablet, two small tablet, one narrow mobile where appropriate.
- Mobile preserves search and replaces desktop sidebar with a fixed bottom navigation plus an expandable menu for secondary destinations.

## Components

- Navigation: `#121212`, 14px; inactive `#b3b3b3`, active white/700 with functional green indicator.
- Buttons/tabs: pills on `#1f1f1f`, white text, green selected/primary state.
- Search: `#1f1f1f`, 500px radius, icon-aware padding, inset border, white text.
- Cards: `#181818` / `#1f1f1f`, 6–8px radius, no raw bright outlines, subtle hover lightening and dark shadow.
- Tables: compact rows, sticky dark headers, row hover on `#1f1f1f`, rounded table container.
- Dialogs/drawers: `#181818`, 8–20px radius as context requires, heavy shadow.

## Data visualization

- Chart surfaces use `#181818`; grid `#2a2a2a`; axes and labels `#b3b3b3`.
- Green is the principal series and active/highlight color.
- Multi-series charts pair green with a neutral high-contrast silver and retain a legend/table view, avoiding unrelated brand colors.
- Tooltips use elevated charcoal, 8px radius, heavy shadow, value-first hierarchy.
- Marks remain thin and restrained; chart interactions provide hover/focus tooltips and every chart retains a table alternative.

## Motion

- Fast transitions: 120–180ms; page/section entrances: 240–320ms.
- Standard easing: `cubic-bezier(.2,0,0,1)`.
- Hover lift only on appropriate elevated cards/artwork; no bouncing, parallax, particles, or constant animation.
- Route content fades and rises subtly once.
- Reduced motion disables entrances, smooth scrolling, transforms, and long transitions.
