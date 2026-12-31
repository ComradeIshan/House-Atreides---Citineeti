# Quick Start Guide

## 🚀 Your New CitiNeeti Has 3 Environments

---

## 1️⃣ Apple-Inspired Front Page

### URL
```
http://localhost:3000/
```

### What to Try
1. **Move your mouse** → 28px circle inverts everything underneath
2. **Hover navbar links** → They magnify like macOS Dock
3. **Sweep between links** → Watch the pill slide smoothly
4. **Scroll down** → Navbar shrinks, stats count up, bars grow
5. **Hover mode cards** → They lift with shadow
6. **Click any button** → Smooth press animation (scale 0.97)

### Key Features
- ✨ Inverting cursor (backdrop-filter magic)
- 🎯 Dock-style navbar with magnification
- 📊 Animated statistics (count-up once)
- 🎴 Swipeable mode cards
- 📈 Growing comparison bars
- ⚡ 60fps smooth everywhere

---

## 2️⃣ Indore 3D Digital Twin (NEW!)

### URL
```
http://localhost:3000/indore
```

### What to Try
1. **See the 3D map** → Real buildings from Vijay Nagar, Bhawarkua, IT Park
2. **Click infrastructure types** → Bridge, Road, Drainage, etc.
3. **Click on the map** → Place infrastructure
4. **Rotate the view** → Drag to orbit the 3D scene
5. **Check ward panels** → See economic metrics per area
6. **Run simulation** → See traffic and economic impact

### Key Features
- 🗺️ Real geographic data (OpenStreetMap)
- 🏢 Accurate building footprints
- 🛣️ True road network
- 🏗️ Interactive infrastructure placement
- 📊 Ward-based metrics
- 🚗 Traffic simulation (illustrative)

---

## 3️⃣ Original Malwa-Nagar Simulator

### URL
```
http://localhost:3000/world
```

### What to Try
1. **Allocate budget** → Distribute ₹100 Cr across sectors
2. **Run 10-year simulation** → See projections
3. **Try different modes** → Status-Quo, Policy Sandbox, Crisis
4. **View 3D city** → Interactive miniature diorama
5. **Check metrics** → GDP, debt, employment, sentiment

### Key Features
- 🏙️ Synthetic 6-ward city
- 💰 Budget allocation (₹100 Cr annual)
- 📈 10-year mathematical projections
- 🎮 Three simulation modes
- 📊 Comprehensive metrics

---

## 🎨 Design Highlights

### Colors
```css
Background: #faf8f5  (warm off-white)
Text:       #0a0908  (near-black)
Primary:    #1f4d3a  (deep green)
Accent:     #c9a961  (gold)
```

### Typography
```
Hero:  72-96px, weight 700
Body:  17-19px, line-height 1.5
Font:  -apple-system, BlinkMacSystemFont, Inter
```

### Motion
```
Easing: cubic-bezier(0.22, 1, 0.36, 1)
Hover:  200ms
Click:  120ms
Reveal: 600ms
```

---

## 📱 Responsive Behavior

### Desktop (> 1024px)
- Full dock navbar with magnification
- 28px inverting cursor
- Side-by-side hero layout

### Tablet (768px - 1024px)
- Stacked hero layout
- Touch-optimized interactions

### Mobile (< 768px)
- Hamburger menu
- Normal cursor (cursor hidden)
- Swipeable cards

---

## ⌨️ Keyboard Navigation

### Front Page
- `Tab` → Focus next element
- `Enter` → Click focused button/link
- `Space` → Activate focused button
- Navbar links fully keyboard accessible

### Indore Map
- Arrow keys → Rotate view
- `+/-` → Zoom in/out
- `Space` → Pause/resume simulation

---

## 🧪 Quick Test Checklist

### Front Page
- [ ] Cursor inverts text
- [ ] Cursor inverts buttons
- [ ] Navbar links magnify on hover
- [ ] Pill slides smoothly
- [ ] Stats count up once
- [ ] Comparison bars grow
- [ ] Mode cards lift on hover
- [ ] Buttons press on click

### Indore Map
- [ ] 3D buildings render
- [ ] Can place infrastructure
- [ ] Can rotate view
- [ ] Ward metrics update
- [ ] Simulation runs

### Original Simulator
- [ ] Budget sliders work
- [ ] Simulation runs
- [ ] 3D city renders
- [ ] Mode switching works

---

## 🐛 Troubleshooting

### Cursor not working?
- **Check browser**: Needs backdrop-filter support (Chrome, Edge)
- **Touch device**: Cursor auto-disabled on phones/tablets
- **Fallback**: Normal cursor shows if unsupported

### Navbar pill not showing?
- **By design**: Appears on first hover, not on load
- **Try**: Hover any navigation link

### Indore map not loading?
- **Check route**: Visit `/indore` not `/indore/`
- **Wait**: 3D scene takes a few seconds to render
- **Check console**: Look for any error messages

### Performance issues?
- **GPU acceleration**: Check if hardware acceleration enabled
- **Multiple tabs**: Close other heavy tabs
- **Dev mode**: Production build will be faster

---

## 📂 File Locations

### Redesign
```
src/components/InvertingCursor.tsx    ← Cursor
src/components/DockNavbar.tsx         ← Navbar
src/app/page-redesign.tsx             ← Homepage
```

### Indore
```
src/app/indore/                       ← UI components
src/lib/indore/                       ← Logic & rendering
data/indore.geojson                   ← Geographic data
```

### Original
```
src/app/world/                        ← Simulator
src/components/world/                 ← 3D components
```

---

## 📚 More Documentation

- **Full redesign details**: `REDESIGN_COMPLETE.md`
- **Indore integration**: `INDORE_INTEGRATION.md`
- **Complete summary**: `FINAL_SUMMARY.md`
- **Modifications log**: `MODIFICATIONS_LOG.md`

---

## 🎉 Enjoy!

You have three independent, beautiful environments:

1. 🎨 **Front page** - Apple-inspired design
2. 🗺️ **Indore twin** - Real 3D city map
3. 🏙️ **Simulator** - Budget allocation tool

All coexisting perfectly with no conflicts!

**Server**: http://localhost:3000/

Happy exploring! 🚀
