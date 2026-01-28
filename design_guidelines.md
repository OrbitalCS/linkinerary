# Linkinerary Design Guidelines

## Brand Identity

**Purpose**: Ultra-fast trip planning that gets out of your way. Create → Share → Go.

**Personality**: Efficient minimalist with travel optimism. Not a travel magazine - a utility that respects your time. Think Notion's clarity meets Google Maps' reliability, with a hint of warmth.

**Memorable Element**: Gradient time blocks on the timeline create a "day flow" visual that makes your plan feel real and exciting, not just a list.

## Navigation Architecture

**Root Structure**: Single-page app with URL-based routing (no drawer, no tabs)

**Screens**:
1. **/** - Create Plan (entry point)
2. **/p/:planId** - Timeline View (core screen, view or edit mode)
3. **Modal: Add/Edit Activity** - Overlays timeline
4. **Modal: Share Panel** - Shows link, QR code, export options

## Screen-by-Screen Specifications

### 1. Create Plan Screen (/)
**Purpose**: Get user into their plan in <60 seconds

**Layout**:
- No header
- Centered form card with generous padding
- Top inset: 20vh (vertical centering)
- Bottom inset: 80px

**Components**:
- App wordmark at top (large, friendly)
- Form fields in vertical stack:
  - Text input: "Trip name" (placeholder: "Weekend in Tokyo")
  - Date picker: "Start date"
  - Date picker: "End date"
- Primary button: "Create link" (full-width, bold)
- Footer text: "No account needed • Share the link to collaborate"

**Empty State**: None (this IS the entry)

---

### 2. Timeline View (/p/:planId)
**Purpose**: See the plan at a glance, add activities, share, navigate

**Layout**:
- **Header** (sticky, white bg with subtle shadow):
  - Left: Plan title (truncated, bold)
  - Right: Share icon button
  - Below title: Date range in small gray text
- **Main Content** (scrollable):
  - Top padding: 80px (header height + spacing)
  - Bottom padding: 100px (FAB clearance)
  - Grouped by day with date headers
  - Activity cards within each day
- **Floating Action Button** (if edit mode):
  - Bottom-right, 16px from edges
  - "+ Add activity"
  - Drop shadow: offset(0,2), opacity 0.10, radius 2

**Components**:
- **Day Header**: Date formatted as "Monday, Jan 15"
  - Top border in primary color (2px)
  - Padding: 20px 16px 8px
- **Activity Card**:
  - White bg, rounded 12px, padding 16px
  - Margin: 8px 16px
  - Subtle border (not shadow)
  - Layout (vertical stack):
    - Time (large, semibold, primary color)
    - Place (body text, dark)
    - Notes (small, gray, italic if present)
    - Navigation buttons (horizontal, equal width):
      - "Apple Maps" (system blue)
      - "Google Maps" (Google brand color #4285F4)
    - Edit/Delete controls (if edit mode, subtle, top-right)

**Empty State**: 
- Center screen when no activities
- Illustration: empty-timeline.png
- Text: "Add your first stop"
- Subtext: "Tap + to start building your day"

---

### 3. Add/Edit Activity Modal
**Purpose**: Quick entry of time, place, optional details

**Layout**:
- Bottom sheet on mobile (slides up 70% screen height)
- Rounded top corners (16px)
- Header with title and X close button
- Scrollable form below header

**Components**:
- Form fields (vertical stack, 16px gaps):
  - Date selector (shows only dates within plan range)
  - Time input (HH:MM, keyboard type: time)
  - Text input: "Place" (required, large tap target)
  - Text area: "Notes" (optional, 3 rows, subtle bg)
- Footer buttons (horizontal):
  - Cancel (text button, left)
  - Save (primary button, right)

---

### 4. Share Panel Modal
**Purpose**: Copy link, show QR, export options

**Layout**:
- Bottom sheet (60% screen height)
- White bg, rounded top (16px)
- Padding: 24px

**Components** (vertical stack, 24px gaps):
- Title: "Share this plan"
- Link display box (gray bg, rounded, padding 12px, with copy icon)
- QR code (centered, 200x200px, generated from view URL)
- Export section:
  - Label: "Download"
  - Button: "Text agenda (.txt)"
  - Button: "Calendar (.ics)"
- Close button at bottom

---

## Color Palette

**Primary**: #3B82F6 (clear blue - reliable, travel-friendly)
**Primary Dark**: #2563EB (for pressed states)

**Background**: #F9FAFB (subtle warm gray)
**Surface**: #FFFFFF (cards, modals)

**Text Primary**: #111827 (near-black)
**Text Secondary**: #6B7280 (gray)
**Text Tertiary**: #9CA3AF (light gray)

**Border**: #E5E7EB (subtle dividers)

**Semantic**:
- Success: #10B981 (green)
- Error: #EF4444 (red)
- Warning: #F59E0B (amber)

**Accent Gradient** (for time blocks):
- Start: #3B82F6
- End: #8B5CF6 (purple tint, creates visual "flow" across days)

---

## Typography

**Font**: System stack (SF Pro on iOS, Roboto on Android, Segoe on Windows)

**Type Scale**:
- Hero: 32px, Bold (plan titles on create screen)
- H1: 24px, Semibold (day headers)
- H2: 18px, Semibold (activity times)
- Body: 16px, Regular (places, form labels)
- Small: 14px, Regular (notes, metadata)
- Caption: 12px, Regular (footer text)

**Line Heights**: 1.5 for body, 1.3 for headings

---

## Visual Design

**Touchable Feedback**: All buttons/cards scale to 0.98 on press (subtle, snappy)

**Icons**: Use Lucide React (clean, modern icon set)
- Share: share-2
- Close: x
- Add: plus
- Edit: edit-2
- Delete: trash-2
- Maps: map-pin

**Borders**: Prefer subtle 1px borders over heavy shadows (cleaner, more modern)

**Spacing Scale**:
- xs: 4px
- sm: 8px
- md: 16px
- lg: 24px
- xl: 32px

**FAB Shadow** (only floating elements):
- shadowOffset: width 0, height 2
- shadowOpacity: 0.10
- shadowRadius: 2

---

## Assets to Generate

1. **empty-timeline.png**
   - Simple line illustration of a calendar with a pin
   - Colors: primary blue + light gray
   - Style: Minimal, friendly, 240x180px
   - WHERE USED: Timeline screen when no activities exist

2. **qr-placeholder.png** (optional fallback)
   - Not needed if QR generates client-side
   - WHERE USED: Share panel if QR library fails

3. **favicon.png**
   - Simple "L" mark or pin icon in primary blue
   - 32x32px, clear at small size
   - WHERE USED: Browser tab

**Note**: No app icon or splash needed (this is a web app, not native)