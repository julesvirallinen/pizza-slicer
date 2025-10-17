# 🍕 Pizza Meeting Simulator

An interactive game where you try to fairly divide a pizza among meeting participants using freeform cuts.

## How to Play

1. Open `index.html` in your browser
2. Set the number of meeting participants (2-12)
3. **Click and drag** to create cut lines anywhere across the pizza
4. Try to make the slices as equal as possible to avoid office drama
5. Click "Serve Pizza" to see the distribution results

## Features

- Visual pizza with realistic toppings (pepperoni, mushrooms, peppers, olives, onions, basil)
- Freeform cutting - cuts can be anywhere, not just from the center
- Accurate area calculation using grid-based analysis
- **Individual piece breakdown** showing each person's share from smallest to largest
- Named participants (Alice, Bob, Carol, etc.)
- Fairness scoring system
- Responsive design
- Beautiful gradient UI
- Visual feedback while drawing cuts

## Results Display

After serving the pizza, you'll see:

- Each participant's name and their slice percentage
- Deviation from the average slice size
- Pieces sorted from smallest to largest
- Visual highlighting of the smallest (red border) and largest (green border) pieces
- Fairness assessment with appropriate office drama warnings

## Scoring

The game calculates the actual area of each piece and compares them:

- **Perfect**: All slices within 2% of equal area - No complaints!
- **Fair**: Maximum variation < 5% - Most people happy
- **Uneven**: Maximum variation < 15% - Someone might complain...
- **Very Unfair**: Maximum variation ≥ 15% - Expect office drama!

The game measures the maximum deviation from the average slice area.
