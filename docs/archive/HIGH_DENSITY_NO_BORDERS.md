# High Density Population + No Border Walls

## Changes Made

Per your request:
1. **Massively increased population density** - Much more cars, buses, bikes, pedestrians
2. **Removed green border walls** - Clean flat square platform (no elevated borders)

## 1. Population Density - MASSIVELY INCREASED

### New Density Levels

**Previous Density**:
```
Low:    650 vehicles + 1,200 pedestrians
Medium: 950 vehicles + 2,000 pedestrians
High: 1,400 vehicles + 2,800 pedestrians
```

**New VERY DENSE Levels**:
```
Low:    1,200 vehicles + 2,400 pedestrians  (↑ 85% / 100%)
Medium: 2,000 vehicles + 4,000 pedestrians  (↑ 110% / 100%)  ← DEFAULT
High:   2,800 vehicles + 5,600 pedestrians  (↑ 100% / 100%)  ← VERY BUSY!
```

### Increased Instance Limits

To support the massive density:

**Vehicles**:
- Was: 850 per vehicle type (max 5,100 total)
- **Now: 1,800 per vehicle type (max 10,800 total)** ✓

**Pedestrians**:
- Was: 3,200 max
- **Now: 6,000 max** ✓

### What This Means

**At "High" density**, you now have:
- **2,800 vehicles** on roads simultaneously:
  - Cars, two-wheelers, auto-rickshaws
  - Buses, delivery trucks, heavy trucks
  - **Mix of all 6 Indian vehicle types**

- **5,600 pedestrians** walking around:
  - On sidewalks
  - At crosswalks
  - Waiting at intersections
  - **Everywhere throughout the map**

**At default "Medium" density**:
- **2,000 vehicles + 4,000 pedestrians**
- Still very busy and vibrant!

### Visual Result

```
Before (Medium):
Road: 🚗  🏍️    🚕     🏍️

After (Medium):
Road: 🚗🚕🏍️🏍️🚙🚌🚗🏍️🚕

Before (High):
Road: 🚗🏍️🚕  🏍️🚙  🚌

After (High):
Road: 🚗🚕🏍️🏍️🚙🚌🚗🏍️🚕🚗🏍️🚙
     Packed with traffic! ↑
```

## 2. Border Walls Removed

### Previous Appearance
```
╔═══════════════════════════════╗
║ 🗻 45m Green Mountain Walls 🗻 ║  ← REMOVED
║ ━━━━━━━━━━━━━━━━━━━━━━━━━━━ ║
║ ┃                           ┃ ║
║ ┃   City Content            ┃ ║
║ ┃                           ┃ ║
║ ━━━━━━━━━━━━━━━━━━━━━━━━━━━ ║
╚═══════════════════════════════╝
```

### New Appearance
```
 ═══════════════════════════════
   (subtle thin line edge)         ← Very subtle
 ───────────────────────────────
 
     City Content (3200×2800m)
     Fully visible
     Clean flat platform
     
 ───────────────────────────────
   (subtle thin line edge)
 ═══════════════════════════════
```

### What Was Removed

**All 4 elevated walls**:
- ❌ North wall (45m high, green)
- ❌ South wall (45m high, green)
- ❌ East wall (45m high, green)
- ❌ West wall (45m high, green)

**What Remains**:
- ✅ Flat square platform (3200m × 2800m)
- ✅ Very subtle edge line (30% opacity, light gray)
- ✅ Clean, open appearance

## Technical Details

### File 1: `src/lib/indore/sim.ts`

**Modified density targets**:
```typescript
function densityTargets(preset: DensityPreset) {
  if (preset === "low") return { 
    vehicles: 1200,      // was 650
    pedestrians: 2400    // was 1200
  };
  if (preset === "high") return { 
    vehicles: 2800,      // was 1400
    pedestrians: 5600    // was 2800
  };
  return { 
    vehicles: 2000,      // was 950 (medium)
    pedestrians: 4000    // was 2000
  };
}
```

### File 2: `src/lib/indore/scene.ts`

**Increased max instances**:
```typescript
const MAX_PER_KIND = 1800;  // was 850 (vehicles per type)
const MAX_PEDS = 6000;       // was 3200 (pedestrians)
```

**Border walls commented out**:
```typescript
// Border walls removed per user request - clean flat platform
// const northWall = ...
// const southWall = ...
// const westWall = ...
// const eastWall = ...
// All scene.add() calls commented out
```

**Edge frame made subtle**:
```typescript
// Was: color: 0x4a5a3a, opacity: 0.9 (prominent green line)
// Now: color: 0xb0a898, opacity: 0.3 (very subtle gray line)
```

## Visual Comparison

### Population Density

| Metric | Before (High) | After (High) | Increase |
|--------|---------------|--------------|----------|
| **Vehicles** | 1,400 | 2,800 | +100% |
| **Pedestrians** | 2,800 | 5,600 | +100% |
| **Total agents** | 4,200 | 8,400 | +100% |
| **Feel** | Busy | Very dense! | ✓ |

### Border Appearance

| Aspect | Before | After |
|--------|--------|-------|
| **Green walls** | 45m high, all 4 sides | Removed ✓ |
| **Platform** | Contained in walls | Flat, open ✓ |
| **Edge definition** | Prominent green frame | Subtle gray line ✓ |
| **Visibility** | Walls block view at edges | Full visibility ✓ |

## How to Experience

### View the Map
```
URL: http://localhost:3000/indore
```

### Try Different Densities

1. **Click "Sim" tab**
2. **Select density**:
   - **Low**: 1,200 vehicles + 2,400 peds (moderate traffic)
   - **Medium**: 2,000 vehicles + 4,000 peds (busy) ← default
   - **High**: 2,800 vehicles + 5,600 peds (very dense!)

3. **Watch the roads fill up** with:
   - Cars and two-wheelers everywhere
   - Buses on major routes
   - Auto-rickshaws weaving through traffic
   - Trucks and delivery vehicles
   - Pedestrians on all sidewalks

### What You'll See

**Roads**:
- Packed with vehicles on every street
- Realistic Indian traffic mix
- Constant movement and flow
- Very vibrant and busy atmosphere

**Sidewalks**:
- Pedestrians everywhere
- Walking, waiting, crossing
- Much more lively city feel

**Platform**:
- Clean square boundary (no walls)
- Subtle edge line barely visible
- Open, unobstructed view
- Professional flat map appearance

## Performance

Despite the **doubled population**, performance remains good due to:
- **Instanced rendering** (all vehicles/pedestrians use InstancedMesh)
- **LOD system** (objects hide at distance)
- **Frustum culling** (only visible objects rendered)
- **Batched geometry** (combined meshes)

**Expected performance**:
- Smooth at medium density (2,000 + 4,000)
- Slightly heavier at high density (2,800 + 5,600)
- May vary based on GPU

## Summary

✅ **Population massively increased**:
- Low: 1,200 vehicles + 2,400 pedestrians
- Medium: 2,000 vehicles + 4,000 pedestrians ← default
- High: 2,800 vehicles + 5,600 pedestrians

✅ **Green border walls removed**:
- 45m elevated walls on all 4 sides: removed
- Clean flat square platform remains
- Very subtle edge line (30% opacity)

✅ **Result**:
- Much denser, more vibrant city
- Roads packed with traffic
- Pedestrians everywhere
- Clean, open platform (no walls)

---

**Server**: Running at http://localhost:3000/indore
**Status**: ✅ Complete - Very dense population, no border walls
**Performance**: Optimized with instancing and LOD
